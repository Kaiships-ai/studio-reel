// One line -> a draft stick-man reel (the format's size). The AI writes only the script and the shot list, in ONE model call (one
// repair call at most); scripts do the rest: set, casting, blocking, cameras, timing, voice, music, mix, render, check.
//   node styles/stick-man/tools/run/oneline.mjs "<line>" --format what-if [--out films/<slug>] [--plan <plan.json>] [--voice kokoro]
// --script <script.json>: a script-director script instead of the model call (scriptdirector-check.mjs: the same validator, then
// Kai's approval, script-approved.json beside it; --auto skips the approval, for the N-reel mode).
// --plan: skip the model and build from a plan you have (a test, or a rerun of oneline.json's plan).
// --stop script | storyreel: end after that stage (a plan to run elsewhere with --plan; a story reel to review).
// --format: the format file (formats/<name>.json; default ricksclips). --size 720x1280: the render size (9:16, at most
// 720x1280; default the format's `size`, else 270x480). Every generated file's hash goes in
// oneline.json `generated`, so tools/review/scoreboard.mjs can count hand edits made after the run.
// Voice: the format's own voice first when the format names a `voice.provider` (voicetake.mjs, voiceqa.mjs), then the Gemini
// TTS (voice.py), then the offline Kokoro voice (core/tts/tts.py); each step down is logged with its reason
// (voice_format_error, voice_error). --voice kokoro goes straight to Kokoro.
// --recipe none: the bare street build instead of the format's recipe (recipes/<format>.json, recipe.mjs), which runs when no
// look flag is given. --template h2: the light, frame, camera, set and world layers; --layers a,b picks layers for an A|B.
// Each look flag that overrides the recipe lands in oneline.json `recipe.overridden`.
// --world one: ONE world for the whole reel (the plan's world: its light and sky) with a spot in it per beat, built once side by
// side, one camera flight spot to spot (kit/templates/oneworld.js, kit/sets/oneworld.js); needs the camera and world (or hero) layers.
// --link portal|city|mixed (with --world one): how the camera gets from spot to spot without showing the world's edge
// (kit/templates/oneworld.js LINKS): dark doorways, an avenue through a city of blocks, or both; left out, the hop over the city.
// --pantry <dir>: with the pantry layer, a film's asset folder (from the repo root) whose pieces stand in the worlds (kit/templates/pantry.js).
// --take <take.mp3>: a take made before (its <take>-timeline.json beside it, voicetake.mjs reuseTake) is the film's voice, no
// provider called, no key needed; its lines must be the script's word for word, and when the script's approval names a take
// (voicetake.mjs approvedTake) it must be that one.
// Stages (each timed into films/<slug>/oneline.json as it ends): film (new_film.mjs) · script (claude -p, Sonnet: the format
// file + the compact catalog of oneline-plan.mjs, never the process docs) · voice (voice.py, align.py) · storyreel (station 3:
// the shot list in storyboard.json, animatic.mjs -> review/animatic_v001.mp4, oneline-storyreel.mjs checks it; a failed check
// stops here, before build, unless --storyreel warn; --stop storyreel ends here for a review) · build (reel.js,
// reel2.js, storyboard.json with each line's must_show, ambience) · music (bed.py by the plan's mood) · mix (mix.py) ·
// rows (shot.mjs --dbg) · render (shot.mjs --mp4 270x480) · sheet (one frame per line) · check (tools/gates/pictures.mjs:
// every promised picture on screen). Exit 1 when the check fails, 2 when a stage cannot run.
// places (with the world or hero layer, not --world one): the script's places get their sets before anything is built
// (oneline-places.mjs): the world bible bible/WORLD.md, order.json with one set line per place, each set from the pantry or
// made in code and accepted by station 5 (--refs <dir>/<place id>.jpg gives a place's reference photo; else Wikimedia
// Commons). --stop places ends after it. A place no set can stand in stops the run (exit 2).
// --stations on|dry (off by default): after the story reel, the asset stations (oneline-stations.mjs: breakdown, shot check,
// order, spec, make-prop, assetdoctor, dailies, accept, pantry), one row each in oneline.json `stations`; dry lists the
// stations that cost money or a render with their commands. --era period|modern (default modern), --bible <WORLD.md>,
// --refs <dir> (a reference picture per prop need, <need>.jpg), --prop-cap <min> (45).
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { run, start } from '../../../../kit/env.mjs';
import { readFormat, prompt, parseReply, validate, buildFilm, lineFrames } from './oneline-plan.mjs';
import { crowdReport, pickCrew } from './oneline-crowd.mjs';
import { evaluate } from '../gates/lib/gate.mjs';
import { GATE } from '../gates/pictures.mjs';
import { prepro } from '../gates/prepro.mjs';
import { loadFilm } from './shotlist.mjs';
import { shotList, storyCheck, reelProbe, reelVsFinal, report as storyReport } from './oneline-storyreel.mjs';
import crypto from 'node:crypto';
import { loadScript, approvalOf } from './scriptdirector-check.mjs';
import { reuseTake, takeRows, approvedTake, envKey } from './voicetake.mjs';
import { resolveLook } from './recipe.mjs';
import { sfxFaults, FLOOR_PER_MIN } from './oneline-sfx.mjs';
import { stagePrompt, applyStage, stageFaults, stageGate } from './oneline-staging.mjs';
import { dressFaults, coverFaults, placedFaults } from './oneline-dress.mjs';
import { cameraFaults, cutRate, hookEnd } from './oneline-camera.mjs';
import { emanataFaults } from './oneline-emanata.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../../../..');
const argv = process.argv.slice(2), A = {}, pos = [];
for (let i = 0; i < argv.length; i++) argv[i] === '--auto' || argv[i] === '--voice-format' ? (A[argv[i].slice(2)] = true) : argv[i].startsWith('--') ? (A[argv[i].slice(2)] = argv[++i]) : pos.push(argv[i]);
const LINE = pos[0], DEFAULTS = [];
if (!LINE) { console.error('usage: oneline.mjs "<line>" [--format <name>] [--out films/<slug>] [--plan <plan.json>]'); process.exit(2); }
if (!A.format) { A.format = 'ricksclips'; DEFAULTS.push('format'); }
const { format: F, error } = readFormat(A.format);
const RC = resolveLook(A, A.format);
if (RC.error) { console.error(RC.error); process.exit(2); }
const TPL = RC.layers;
const WO = { worlds: TPL.includes('world'), hero: TPL.includes('hero'), one: RC.world === 'one', roles: TPL.includes('roles') && TPL.includes('hero') };   // roles (P1 A1)   // one: ONE world for the reel, a spot in it per beat, one flight (kit/templates/oneworld.js)
WO.stage = TPL.includes('stage') && TPL.includes('hero');
if (A.world != null && A.world !== 'one') { console.error('--world: one'); process.exit(2); }
if (A.link != null && (!WO.one || !['portal', 'city', 'mixed'].includes(A.link))) { console.error('--link portal|city|mixed (with --world one)'); process.exit(2); }
if (A.join != null && !['cut', 'd6', 'd12'].includes(A.join)) { console.error('--join cut|d6|d12 (how two places meet: a plain cut, a 6 or 12 frame dissolve)'); process.exit(2); }
if (A.dof != null && !['off', 'light', 'rick'].includes(A.dof)) { console.error('--dof off|light|rick (the lens blur on every shot)'); process.exit(2); }
if ('take' in A && !(A.take && /\.mp3$/i.test(A.take) && fs.existsSync(A.take))) { console.error('--take <take.mp3>: an existing .mp3 (its <take>-timeline.json beside it)'); process.exit(2); }
if (A.stations != null && !['off', 'on', 'dry'].includes(A.stations)) { console.error('--stations off|on|dry (the asset stations before the build: oneline-stations.mjs)'); process.exit(2); }
const STATIONS = A.stations === 'on' || A.stations === 'dry';
if (WO.one && !(TPL.includes('camera') && (WO.worlds || WO.hero))) { console.error('--world one needs the camera layer and the world or hero layer'); process.exit(2); }   // world: a place per beat; hero: the named thing big, an insert on it, faces, people
if (error) { console.error(error); process.exit(2); }
if (!A.size) DEFAULTS.push('size');
const [W, H] = A.size ? A.size.split('x').map(Number) : F.size || [270, 480];

const base = (A.out ? path.basename(A.out) : LINE.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').split('-').slice(0, 6).join('-')) || 'oneline';
let slug = base; for (let k = 2; fs.existsSync(path.join(ROOT, 'films', slug)); k++) slug = `${base}-${k}`;
const FILM = path.join(ROOT, 'films', slug), rel = `films/${slug}`;
const LOG = { line: LINE, format: A.format, film: rel, recipe: RC.recipe, template: TPL.length ? { name: RC.look, layers: TPL, ...(A.pantry ? { pantry: A.pantry } : {}), ...(WO.one ? { world: 'one' } : {}), ...(A.link ? { link: A.link } : {}), ...(A.join ? { join: A.join } : {}), ...(A.dof ? { dof: A.dof } : {}) } : null, size: [W, H], ...(DEFAULTS.length ? { defaults: DEFAULTS } : {}), started: new Date().toISOString(), stages: {}, ai: { calls: [], tokens: 0, cost_usd: 0 } };
const T0 = Date.now(), save = () => { LOG.total_s = +((Date.now() - T0) / 1000).toFixed(1); fs.writeFileSync(path.join(FILM, 'oneline.json'), JSON.stringify(LOG, null, 1) + '\n'); };
function stage(name, fn) {
  const t = Date.now(); console.log(`[oneline] ${name} ...`);
  try { const r = fn(); LOG.stages[name] = +((Date.now() - t) / 1000).toFixed(1); save(); console.log(`[oneline] ${name} ${LOG.stages[name]} s`); return r; }
  catch (e) { LOG.stages[name] = +((Date.now() - t) / 1000).toFixed(1); LOG.failed = { stage: name, error: String(e.message || e).slice(0, 2000) }; if (fs.existsSync(FILM)) save(); console.error(`[oneline] ${name} failed: ${e.message || e}`); process.exit(2); }
}
const must = (r, what) => { if (r.error || r.status) throw new Error(`${what}: ${r.error?.message || ''}${(r.stderr || '').toString().trim().split('\n').slice(-6).join('\n')} (exit ${r.status})`); return r; };
const py = (args, t = 300000) => must(run('python', args, { capture: true, timeout: t }), args[0].split('/').pop());
const node = (args, t = 300000) => must(run('node', args, { capture: true, timeout: t }), args[0].split('/').pop());

// ---- film
stage('film', () => { node([path.join(HERE, 'new_film.mjs'), slug]);
  if (!fs.existsSync(path.join(ROOT, '.env'))) { LOG.no_env = 'no .env in the library root: the voices that need a key fall back (link or copy it from the main checkout)'; console.warn(`[oneline] ${LOG.no_env}`); } });

// ---- script + shot list: the one model call
function ask(text) {   // the hero layer asks at low effort: its longer plan cost $0.058 a draft at the default (round 3, the listicle)
  const r = spawnSync('claude', ['-p', '--model', 'sonnet', ...(WO.hero ? ['--effort', 'low'] : []), '--output-format', 'json', '--tools', '', '--system-prompt', 'You write short-video scripts and shot lists. Reply with one JSON object only.',
    '--setting-sources', '', '--strict-mcp-config', '--disable-slash-commands', '--no-session-persistence', text], { cwd: os.tmpdir(), encoding: 'utf8', timeout: 240000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 << 20 });
  if (r.error || r.status) throw new Error(`claude -p: ${r.error?.message || r.stderr?.slice(-400)} (exit ${r.status})`);
  const J = JSON.parse(r.stdout), u = J.usage || {};
  const tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  LOG.ai.calls.push({ model: Object.keys(J.modelUsage || {})[0] || 'sonnet', input: u.input_tokens, output: u.output_tokens, cache_read: u.cache_read_input_tokens, cache_write: u.cache_creation_input_tokens, tokens, cost_usd: J.total_cost_usd, api_s: (J.duration_api_ms || 0) / 1000 });
  LOG.ai.tokens += tokens; LOG.ai.cost_usd = +(LOG.ai.cost_usd + (J.total_cost_usd || 0)).toFixed(4);
  return J.result;
}
function stopOnPlacement(P, what) {
  const faults = WO.worlds || WO.hero ? validate(structuredClone(P), F, WO) : [];
  if ((WO.worlds || WO.hero) && !WO.one && !Array.isArray(P.places)) faults.unshift('places: name the places the story happens in ({ id, what, era, palette }); each line\'s world is a place id');
  if (!faults.length) return;
  const flag = A.layers != null ? '--layers' : A.template ? '--template h2' : null;
  const by = flag ? `the ${flag}` : `the ${RC.recipe?.look} recipe's (recipes/${RC.recipe?.id})`;
  throw new Error(`${by} world and hero layers place each line in a world beside its hero; ${what} has ${faults.length} fault(s) for them:\n  ${faults.join('\n  ')}\nname world, hero, insert and others per line, or ${flag ? `drop ${flag}` : 'run --recipe none'} for the bare build`);
}
const plan = stage('script', () => {
  const P = writePlan();
  if (A.take) {
    takeRows(path.resolve(A.take), P.lines);
    const ap = A.script && approvalOf(path.resolve(A.script)), named = ap && fs.existsSync(ap) ? approvedTake(JSON.parse(fs.readFileSync(ap, 'utf8'))) : null;
    if (named && named !== path.basename(A.take)) throw new Error(`--take ${path.basename(A.take)}: the script's approval names the take ${named}`);
    LOG.take_approval = named ? `named by ${path.relative(ROOT, ap)}` : 'no approval names a take: not checked';
  }
  return P;
});
function writePlan() {
  if (A.script) { const r = loadScript(path.resolve(A.script), { auto: !!A.auto }); if (r.error) throw new Error(r.error);
    stopOnPlacement(r.plan, 'the script'); return r.plan; }
  if (A.plan) { const P = JSON.parse(fs.readFileSync(path.resolve(A.plan), 'utf8')); stopOnPlacement(P, 'the plan'); return P; }
  const P = prompt(LINE, F, WO); fs.writeFileSync(path.join(FILM, 'review', 'oneline-prompt.txt'), P);
  let reply = ask(P), plan = null, faults;
  try { plan = parseReply(reply); faults = validate(plan, F, WO); } catch (e) { faults = [`the reply is not JSON: ${e.message}`]; }
  if (faults.length) {   // one repair call, never more
    console.log(`[oneline] plan faults, one repair call:\n  ${faults.join('\n  ')}`); LOG.repair = faults;
    reply = ask(`${P}\n\nYour last reply:\n${reply}\n\nIt has these faults; fix every one and reply with the whole JSON again:\n- ${faults.join('\n- ')}`);
    plan = parseReply(reply); faults = validate(plan, F, WO);
    if (faults.length) throw new Error(`the plan still has faults after one repair:\n  ${faults.join('\n  ')}`);
  }
  return plan;
}
LOG.plan = plan; save();
if (A.stop === 'script') { LOG.stopped = 'script (asked)'; save(); console.log(`[oneline] stopped after the script, as asked: ${rel}/oneline.json`); process.exit(0); }
if ((WO.worlds || WO.hero) && !WO.one) {
  const t = Date.now(), { runPlaces } = await import('./oneline-places.mjs'); console.log('[oneline] places ...');
  try { await runPlaces({ FILM, slug, plan, LOG, save, refs: A.refs ? path.resolve(A.refs) : null }); }
  catch (e) { LOG.stages.places = +((Date.now() - t) / 1000).toFixed(1); LOG.plan = plan; LOG.failed = { stage: 'places', error: String(e.message || e).slice(0, 2000) }; save(); console.error(`[oneline] places failed: ${e.message || e}`); process.exit(2); }
  LOG.stages.places = +((Date.now() - t) / 1000).toFixed(1);
  const faults = validate(structuredClone(plan), F, WO); if (faults.length) { LOG.plan = plan; LOG.failed = { stage: 'places', error: faults.join('\n') }; save(); console.error(`[oneline] the places' sets do not hold the plan:\n  ${faults.join('\n  ')}`); process.exit(2); }
}
LOG.plan = plan; save();
if (A.stop === 'places') { LOG.stopped = 'places (asked)'; save(); console.log(`[oneline] stopped after the places, as asked: ${rel}/order.json`); process.exit(0); }
// with the stations, a promised prop the draft cannot place (not one of its pieces) is a need for the stations, not a
// picture of the draft: the story reel and the build go without it (LOG.plan keeps the script as written)
let NEEDS = plan;
if (STATIONS) { const { draftPlan } = await import('./oneline-stations.mjs'); NEEDS = structuredClone(plan); LOG.plan = NEEDS; LOG.stations_needs = draftPlan(plan); save(); }

// ---- voice: the script, one TTS take, word times (a second take only when the story reel finds the first too long)
const takeVoice = name => stage(name, () => {
  const S = JSON.parse(fs.readFileSync(path.join(FILM, 'vo/script.json'), 'utf8'));
  S.cast = { nar: F.voice.speaker || 'Achird' };
  S.lines = plan.lines.map(l => ({ id: l.id, who: 'nar', beat: l.beat, style: l.style || `${F.voice.style_prefix}`, text: l.text }));
  fs.writeFileSync(path.join(FILM, 'vo/script.json'), JSON.stringify(S, null, 1) + '\n');
  if (A.take) { const T = reuseTake(FILM, path.resolve(A.take), plan.lines); LOG.voice_engine = `take:${T.reused}`; LOG.voice = `take length ${T.seconds} s (reused ${T.sha256.slice(0, 12)})`; return; }
  if (A.voice !== 'kokoro' && F.voice.provider && formatVoiceTook()) return;
  LOG.voice_engine = A.voice === 'kokoro' ? 'kokoro' : 'gemini';
  if (LOG.voice_engine === 'gemini' && !envKey('GOOGLE_API_KEY', ROOT)) { LOG.voice_error = 'no GOOGLE_API_KEY in .env or the environment'; LOG.voice_engine = 'kokoro'; }
  else if (LOG.voice_engine === 'gemini') try { py([path.join(HERE, 'voice.py'), FILM, '--take', S.cast.nar], 100000); } catch (e) { LOG.voice_error = e.message.slice(0, 300); LOG.voice_engine = 'kokoro'; }
  if (LOG.voice_engine === 'kokoro') kokoro(S.lines);
  const al = run('python', [path.join(HERE, 'align.py'), FILM], { capture: true, timeout: 300000 });
  if (!fs.existsSync(path.join(FILM, 'vo/words.json'))) must(al, 'align.py');
  LOG.voice = (al.stdout || '').split('\n').find(l => l.startsWith('take length')) || null;
});
function formatVoiceTook() {
  let r;
  try {
    const keep = ['id', 'class', 'text', 'delivery', 'emphasis', 'pause_before', 'who', 'parts'];
    fs.writeFileSync(path.join(FILM, 'vo/direction.json'), JSON.stringify({ lines: plan.lines.map(l => Object.fromEntries(keep.filter(k => l[k] != null).map(k => [k, l[k]]))) }, null, 1) + '\n');
    r = run('node', [path.join(HERE, 'voicetake.mjs'), FILM, '--format', A.format], { capture: true, timeout: 400000 });
    if (r.error || r.status) throw new Error((r.stderr || r.error?.message || '').trim());
  } catch (e) {
    LOG.voice_format_error = String(e.message || e).slice(0, 300);
    console.log(`[oneline] voice: the format voice failed (${LOG.voice_format_error}); falling back to Gemini / Kokoro`);
    return false;
  }
  LOG.voice_engine = `${F.voice.provider}:${F.voice.voice_name}:${F.voice.model}`;
  LOG.voice = (r.stdout || '').trim().split('\n').at(-1);
  const q = run('node', [path.join(HERE, 'voiceqa.mjs'), FILM, '--format', A.format], { capture: true, timeout: 700000 });
  try { LOG.voice_qa = q.status ? { error: (q.stderr || '').trim().slice(0, 300) } : JSON.parse(fs.readFileSync(path.join(FILM, 'vo/voice-qa.json'), 'utf8')).warnings; }
  catch (e) { LOG.voice_qa = { error: e.message }; }   // a warning step: it never stops the film
  return true;
}
// the offline voice when the Gemini TTS cannot be reached (core/tts/tts.py, Kokoro, full environment): one wav a line, 0.3 s apart
function kokoro(lines) {
  console.log(`[oneline] voice: Kokoro offline voice${LOG.voice_error ? ` (Gemini: ${LOG.voice_error})` : ''}`);
  const MODEL = ['core/tts/kokoro-v1.0.onnx', 'core/tts/voices-v1.0.bin'].filter(f => !fs.existsSync(path.join(ROOT, f)));
  if (MODEL.length) throw new Error(`the Kokoro offline voice has no model: ${MODEL.join(', ')} missing; fetch it from the library root with pixi run fetch voice (about 350 MB), or give the voices before it a key (${[LOG.voice_format_error && `the format voice: ${LOG.voice_format_error}`, LOG.voice_error && `Gemini: ${LOG.voice_error}`].filter(Boolean).join('; ') || 'none tried'})`);
  const dir = path.join(FILM, 'vo', 'kokoro'); fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'lines.json'), JSON.stringify(lines.map(l => ({ id: l.id, text: l.text, voice: F.voice.kokoro || 'am_michael', speed: 1.05 }))));
  const FULL = path.join(ROOT, '.pixi', 'envs', 'full', process.platform === 'win32' ? 'python.exe' : 'bin/python');   // kokoro-onnx lives only there
  must(spawnSync(FULL, [path.join(ROOT, 'core/tts/tts.py'), path.join(dir, 'lines.json'), dir], { cwd: ROOT, encoding: 'utf8', timeout: 240000 }), 'tts.py (Kokoro)');
  const ins = lines.flatMap(l => ['-i', path.join(dir, `${l.id}.wav`)]);
  const chain = lines.map((_, i) => `[${i}:a]aresample=24000,apad=pad_dur=0.3[a${i}]`).join(';') + ';' + lines.map((_, i) => `[a${i}]`).join('') + `concat=n=${lines.length}:v=0:a=1[o]`;
  must(run('ffmpeg', ['-y', '-v', 'error', ...ins, '-filter_complex', chain, '-map', '[o]', '-ac', '1', '-ar', '48000', path.join(FILM, 'vo', 'vo.wav')], { capture: true, timeout: 120000 }), 'kokoro concat');
}

// ---- story reel (station 3): the shot list cut to the real voice, checked before anything is built or rendered
let words, SB;
const storyReel = name => stage(name, () => {
  words = JSON.parse(fs.readFileSync(path.join(FILM, 'vo/words.json'), 'utf8'));
  SB = { ...buildFilm(plan, words, slug).storyboard, ...shotList(plan, words, F) };
  for (const [f, t] of Object.entries(buildFilm(plan, words, slug).files)) fs.writeFileSync(path.join(FILM, f), t);   // the panels' page reads them
  fs.writeFileSync(path.join(FILM, 'storyboard.json'), JSON.stringify(SB, null, 1) + '\n');
  fs.mkdirSync(path.join(FILM, 'review', 'panels'), { recursive: true });
  node([path.join(ROOT, 'styles/stick-man/tools/render/shot.mjs'), '--film', rel, '--frames', SB.shots.map(s => s.panel_f).join(','), '--out', path.join(FILM, 'review/panels/p_%d.jpg'), '--w', '270', '--h', '480'], 300000);
  for (const s of SB.shots) if (fs.existsSync(path.join(FILM, `review/panels/p_${s.panel_f}.jpg`))) s.panels = [`review/panels/p_${s.panel_f}.jpg`];
  fs.writeFileSync(path.join(FILM, 'storyboard.json'), JSON.stringify(SB, null, 1) + '\n');
  const ANIM = path.join(FILM, 'review', 'animatic_v001.mp4');
  node([path.join(HERE, 'animatic.mjs'), rel, '--v', '1'], 300000);
  const L = loadFilm(FILM), R = storyCheck({ plan, words, F, shots: L.shots, last: L.last, reel: reelProbe(ANIM) });
  const P = prepro(FILM); R.prepro = P.error ? `error: ${P.error}` : `${P.state}, ${P.faults.length} fault(s)`;
  fs.writeFileSync(path.join(FILM, 'review', 'storyreel.md'), storyReport(R, rel));
  LOG.storyreel = { state: R.state, faults: R.faults, measures: R.measures, prepro: R.prepro, mp4: path.relative(ROOT, ANIM) };
  console.log(`[oneline] story reel ${R.state}: ${path.relative(ROOT, ANIM)}${R.faults.map(f => `\n  ${f.id} ${f.where}: ${f.msg}`).join('')}`);
});
takeVoice('voice'); storyReel('storyreel');
// a Gemini take runs long on its own pauses (02/12: the same script 35.4 s, then 46.1 s): one more take, never more
if (LOG.storyreel.faults.some(f => f.id === 'S1') && LOG.voice_engine === 'gemini') {
  LOG.retake = { why: LOG.storyreel.faults.filter(f => f.id === 'S1').map(f => f.msg), first: LOG.storyreel.measures.voice_s };
  console.log(`[oneline] ${LOG.retake.why[0]}: one more take`);
  takeVoice('voice2'); storyReel('storyreel2');
}
if (LOG.storyreel.state !== 'PASS' && A.storyreel !== 'warn') {   // gated before build: --storyreel warn builds anyway
  LOG.stopped = 'storyreel'; save(); console.error(`[oneline] stopped before build: the story reel check failed (${rel}/review/storyreel.md)`); process.exit(1);
}
if (A.stop === 'storyreel') { LOG.stopped = 'storyreel (asked)'; save(); console.log(`[oneline] stopped after the story reel, as asked: ${LOG.storyreel.mp4}`); process.exit(0); }

// ---- the asset stations (--stations on|dry, off by default: then nothing here runs and oneline.json gains no key)
if (STATIONS) {
  const t = Date.now(), { runStations } = await import('./oneline-stations.mjs'); console.log(`[oneline] stations (${A.stations}) ...`);
  try { await runStations({ FILM, slug, plan: NEEDS, SB, LOG, save, mode: A.stations, era: A.era || 'modern', bible: A.bible ? path.resolve(A.bible) : null, refs: A.refs ? path.resolve(A.refs) : null, cap: A['prop-cap'] != null ? +A['prop-cap'] : undefined }); }
  catch (e) { LOG.stages.stations = +((Date.now() - t) / 1000).toFixed(1); LOG.failed = { stage: 'stations', error: String(e.message || e).slice(0, 2000) }; save(); console.error(`[oneline] stations failed: ${e.message || e}`); process.exit(2); }
  LOG.stages.stations = +((Date.now() - t) / 1000).toFixed(1); save();
}

if (WO.stage && plan.lines.some(l => !Array.isArray(l.stage))) stage('staging', () => {
  const P = stagePrompt(plan); fs.writeFileSync(path.join(FILM, 'review', 'staging-prompt.txt'), P);
  let reply, faults;
  try { reply = ask(P); } catch (e) { LOG.staging_error = String(e.message || e).slice(0, 300); console.warn(`[oneline] staging: no model reply, the film goes on unstaged (${LOG.staging_error})`); for (const l of plan.lines) l.stage = []; return; }
  try { faults = stageFaults(applyStage(structuredClone(plan), parseReply(reply))); } catch (e) { faults = [`the reply is not JSON: ${e.message}`]; }
  if (faults.length) { LOG.staging_repair = faults; try { reply = ask(`${P}\n\nYour last reply:\n${reply}\n\nIt has these faults; fix every one and reply with the whole JSON again:\n- ${faults.join('\n- ')}`); } catch (e) { LOG.staging_error = e.message; } }
  try { applyStage(plan, parseReply(reply)); } catch (e) { LOG.staging_error = e.message; for (const l of plan.lines) l.stage = []; }
  const bad = new Set(stageFaults(plan).map(f => f.split(':')[0]));
  for (const l of plan.lines) if (bad.has(l.id)) { (LOG.staging_dropped ||= []).push({ line: l.id, stage: l.stage }); l.stage = []; }
});
LOG.plan = plan; save();
if ((TPL.includes('crowd') || TPL.includes('dress')) && Array.isArray(plan.places)) { const eras = await (await import('./oneline-places.mjs')).placeEras(plan); stage('crew', () => {
  LOG.crew = pickCrew(plan, ask, eras, { cache: path.join(ROOT, 'films', '.crew') });
  if (LOG.crew.skipped) console.warn(`[oneline] crew: no crowd or dress at ${LOG.crew.skipped.join(', ')}: ${LOG.crew.why}`); }); }
// ---- build: set, casting, blocking, cameras, timing from the plan and the word times
const B = stage('build', () => {
  const B = buildFilm(plan, words, slug, 30, TPL, { pantry: A.pantry || null, one: WO.one, link: A.link || null, join: A.join || null, dof: A.dof || null, captions: F.caption_mode || null });
  for (const [f, t] of Object.entries(B.files)) fs.writeFileSync(path.join(FILM, f), t);
  fs.writeFileSync(path.join(FILM, 'storyboard.json'), JSON.stringify({ ...B.storyboard, scenes: SB.scenes, shots: SB.shots }, null, 1) + '\n');
  fs.writeFileSync(path.join(FILM, 'audio/ambience.json'), JSON.stringify(B.ambience) + '\n');
  LOG.acts = B.acts; LOG.promises = B.promises.length; if (B.talk) LOG.talk = B.talk; return B;
});
if (B.staging) { const G = stageGate(B.data, B.staging); LOG.staging = G.rows; LOG.staging_warnings = G.warnings; save();
  if (G.warnings.length) console.warn(`[oneline] staging check, a warning (the render goes on):\n  ${G.warnings.join('\n  ')}`); }
LOG.dress = dressFaults(B.data, plan); save();
if (LOG.dress.length) { LOG.stopped = 'dressing'; save(); console.error(`[oneline] stopped before render: dressing that does not belong to its place${LOG.dress.map(f => `\n  ${f}`).join('')}`); process.exit(1); }
const COVERED = ['cover', 'stage', 'camera', 'hero'].every(l => TPL.includes(l)) && !WO.one;
if (B.staging && COVERED) { const C = cameraFaults(B.data, B.staging); LOG.camera = { faults: C.faults }; save();
  if (C.faults.length) { LOG.stopped = 'camera'; save(); console.error(`[oneline] stopped before render: the camera check failed${C.faults.slice(0, 12).map(f => `\n  ${JSON.stringify(f)}`).join('')}`); process.exit(1); } }
if (COVERED) { LOG.hook = hookEnd(words, plan.lines[0].id, F.hook_seconds_max); save(); }
if (LOG.hook && !LOG.hook.ok) console.error(`[oneline] the hook check fails (exit 1 after the render): line 1's first sentence ends at ${LOG.hook.end_s} s, after ${LOG.hook.max_s} s`);
if (B.emanata) { const E = emanataFaults(B.data, B.emanata, B.staging || []); LOG.emanata = { rows: B.emanata, faults: E }; save();
  if (E.length) { LOG.stopped = 'emanata'; save(); console.error(`[oneline] stopped before render: the emanata check failed${E.map(f => `\n  ${JSON.stringify(f)}`).join('')}`); process.exit(1); } }
if (B.talk?.length) { LOG.stopped = 'lip sync'; save(); console.error(`[oneline] stopped before render: the lip sync check failed${B.talk.map(f => `\n  ${JSON.stringify(f)}`).join('')}`); process.exit(1); }
if ((TPL.includes('crowd') || TPL.includes('dress')) && Array.isArray(plan.places)) stage('crowd', () => {
  const R = crowdReport(plan, B.data, lineFrames(plan, words).lines); LOG.crowd = R;
  if (R.warnings.length) console.warn(`[oneline] crowd check, a warning (the render goes on):\n  ${R.warnings.join('\n  ')}`);
});

if (B.cues) {
  stage('cues', () => {
    node([path.join(ROOT, 'styles/stick-man/tools/render/shot.mjs'), '--film', rel, '--cues', path.join(FILM, 'audio/cues.json')]);
    const R = sfxFaults({ rows: B.cues, cues: JSON.parse(fs.readFileSync(path.join(FILM, 'audio/cues.json'), 'utf8')), words, frames: B.end + 1 });
    LOG.sfx = { per_min: R.perMin, floor: FLOOR_PER_MIN, rows: R.rows, faults: R.faults, warnings: R.warnings };
  });
  if (LOG.sfx.warnings.length) console.warn(`[oneline] sound cue check, a warning (the render goes on):\n  ${LOG.sfx.warnings.join('\n  ')}`);
  if (LOG.sfx.faults.length) { LOG.stopped = 'sound cues'; save(); console.error(`[oneline] stopped before render: the sound cue check failed${LOG.sfx.faults.map(f => `\n  ${JSON.stringify(f)}`).join('')}`); process.exit(1); }
}

// ---- music bed by mood, mix
stage('music', () => py([path.join(HERE, 'bed.py'), String((B.end + 1) / 30 + 0.5), plan.mood, path.join(FILM, 'audio/bed.wav')]));
stage('mix', () => {
  py([path.join(HERE, 'mix.py'), FILM, '--music-stem', path.join(FILM, 'audio/bed.wav')]);
  const lv = fs.readFileSync(path.join(FILM, 'audio/levels.txt'), 'utf8');
  LOG.mix = lv.split('\n').filter(l => /^(voice|music stem|mix|voice over)/.test(l)).map(l => l.replace(/\s+/g, ' ').trim());
});

// ---- rows, render, sheet
if (!(W <= 720 && H <= 1280 && W * 16 === H * 9)) { console.error('--size: 9:16, at most 720x1280'); process.exit(2); }
const SHOT = path.join(ROOT, 'styles/stick-man/tools/render/shot.mjs'), MP4 = path.join(FILM, 'renders', `${slug}_draft_${W}.mp4`);
const ROWS = [SHOT, '--film', rel, '--frames', 'all', '--dbg', path.join(FILM, 'review/shot-rows.jsonl')], RENDER = [SHOT, '--film', rel, '--frames', 'all', '--mp4', MP4, '--audio', path.join(FILM, 'audio/mix.wav'), '--w', String(W), '--h', String(H), '--pad-audio', '1'];
if (WO.roles) {   // roles layer (P1 A1 r1): the rows and the render read only the film's files, so they run side by side (wall: the longer one)
  const t = Date.now(); console.log('[oneline] rows + render (side by side) ...');
  const go = (name, args, ms) => new Promise(res => { const t0 = Date.now(), c = start('node', args, { stdio: ['ignore', 'pipe', 'pipe'] }); let err = '';
    c.stderr.on('data', d => { err = (err + d).slice(-4000); }); c.stdout.resume(); const k = setTimeout(() => c.kill('SIGTERM'), ms);
    c.on('close', code => { clearTimeout(k); LOG.stages[name] = +((Date.now() - t0) / 1000).toFixed(1); res(code ? `${name}: ${err.trim().split('\n').slice(-6).join('\n')} (exit ${code})` : null); }); });
  const bad = (await Promise.all([go('rows', ROWS, 300000), go('render', RENDER, W > 270 ? 1800000 : 540000)])).filter(Boolean);
  LOG.stages['rows+render'] = +((Date.now() - t) / 1000).toFixed(1); save();
  if (bad.length) { LOG.failed = { stage: 'rows+render', error: bad.join('\n').slice(0, 2000) }; save(); console.error(`[oneline] rows + render failed: ${bad.join('\n')}`); process.exit(2); }
  console.log(`[oneline] rows ${LOG.stages.rows} s, render ${LOG.stages.render} s, side by side ${LOG.stages['rows+render']} s`);
} else {
  stage('rows', () => node(ROWS));
  stage('render', () => node(RENDER, W > 270 ? 1800000 : 540000));
}
{ const rows = fs.readFileSync(path.join(FILM, 'review/shot-rows.jsonl'), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); LOG.dress_cover = [...coverFaults(rows), ...placedFaults(rows, B.data)]; save(); }
if (LOG.dress_cover.length) console.error(`[oneline] dressing covers a face:${LOG.dress_cover.map(f => `\n  ${f}`).join('')}`);
const SHEET = path.join(FILM, 'renders', 'contact.jpg');
stage('sheet', () => {
  const mids = plan.lines.map(l => { const p = B.promises.find(x => x.line === l.id && x.f != null) || B.promises.find(x => x.line === l.id); return p.f != null ? Math.min(p.f + 14, p.frames[1] - 1) : Math.round((p.frames[0] + p.frames[1]) / 2); });
  must(run('ffmpeg', ['-y', '-v', 'error', '-i', MP4, '-vf', `select=${mids.map(f => `eq(n\\,${f})`).join('+')},scale=${W}:${H},tile=${mids.length}x1`, '-frames:v', '1', '-fps_mode', 'passthrough', SHEET], { capture: true, timeout: 120000 }), 'contact sheet');
  LOG.sheet_frames = mids;
});

if (COVERED) { const C = (LOG.camera ||= {}).cuts = cutRate(MP4, B.acts.slice(1).map(a => a.frames[0] / 30)); save();
  if (!C.rick) console.warn(`[oneline] ${C.cuts.length} hard cuts in ${C.minutes} min, over rick's ${C.max}: ${B.acts.length} places in the script`);
  if (!C.ok) console.error(`[oneline] hard cuts inside a place at ${C.unplanned.join(', ')} s: the flight jumped`); }
// ---- the check: every promised picture on screen
const t = Date.now(), R = await evaluate(GATE, [rel, '--mp4', MP4]);
LOG.stages.check = +((Date.now() - t) / 1000).toFixed(1);
// the story reel Kai reviewed must be the film that was built: the same frame count as the render
LOG.storyreel.final = reelVsFinal(LOG.storyreel.measures.reel?.frames, reelProbe(MP4)?.frames);
if (!LOG.storyreel.final.ok) console.error(`[oneline] the story reel (${LOG.storyreel.final.reel} f) is not the length of the render (${LOG.storyreel.final.final} f)`);
LOG.check = R.verdict ? { state: R.verdict.state, checked: R.verdict.checked, unmeasured: R.verdict.unmeasured, faults: R.verdict.faults } : { error: R.error };
LOG.generated = Object.fromEntries(['reel.js', 'reel2.js', 'storyboard.json', 'vo/script.json', 'audio/ambience.json'].filter(f => fs.existsSync(path.join(FILM, f)))
  .map(f => [f, crypto.createHash('sha256').update(fs.readFileSync(path.join(FILM, f))).digest('hex').slice(0, 16)]));
LOG.outputs = { mp4: path.relative(ROOT, MP4), sheet: path.relative(ROOT, SHEET), plan: `${rel}/oneline.json`, check: `${rel}/review/pictures.md`, storyreel: LOG.storyreel.mp4 };
save();
console.log(`[oneline] ${rel}: ${LOG.total_s} s wall, AI ${LOG.ai.calls.length} call(s) ${LOG.ai.tokens} tokens $${LOG.ai.cost_usd}; words-have-pictures ${LOG.check.state || 'ERROR'}`);
for (const f of LOG.check.faults || []) console.log(`  MISSING ${f.line} ${f.kind} ${f.what}: ${f.value} (wants ${f.want})`);
console.log(`  ${LOG.outputs.mp4}\n  ${LOG.outputs.sheet}`);
const cameraOk = LOG.camera?.cuts?.ok !== false && LOG.hook?.ok !== false;
process.exit(LOG.check.state === 'PASS' && LOG.storyreel.final.ok && !LOG.dress_cover.length && cameraOk ? 0 : LOG.dress_cover.length || !cameraOk ? 1 : LOG.check.state === 'FAIL' || !LOG.storyreel.final.ok ? 1 : 2);
