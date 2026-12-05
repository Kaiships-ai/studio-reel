// journeys.mjs: every feature in features/ driven for real, one after another, on throwaway films/verify-run*. Run from the library root:
//   node .claude/skills/verify/journeys.mjs [run-id] [--only=new-film,voice,...] [--full] [--any=<finished reel in another style>]
// Each step prints `ok:` or `FAIL:`; exit 1 when any failed. Writes films/verify-evidence/<run-id>/: transcript.txt,
// summary.json, sheet.jpg, draft.mp4, designer.mp4 and flow.mp4, the video a person watches. Needs internet (edge-tts).
// In a worktree the evidence is also copied to ~/.claude/orchestrate/proof/evidence/<branch>/<run-id>/.
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir, hostname, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { run, start } from '../../../kit/env.mjs';
import { EXE, ARGS } from '../../../core/render/browser.mjs';
import { facts, journeyChecks, problems } from '../../../tools/run/preflight.mjs';
import { serve } from '../../../core/render/serve.mjs';

const argv = process.argv.slice(2), pos = argv.filter(a => !a.startsWith('--'));
const flag = k => argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const RUN = pos[0] || new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
const FILMS = resolve('films'), EV = join(FILMS, 'verify-evidence', RUN), MAKE = 'styles/kai-hand-draw/tools/make.mjs', DRAFT = '.claude/skills/verify/draft.mjs';
const FILM = 'films/verify-run', TEST = 'films/verify-run-test', COPY = 'films/verify-run-copy';
// The push checks first (an absolute core.hooksPath runs another checkout's old hook, which has no preflight).
const pre = problems(facts(), journeyChecks(hostname()));   // on the Pro, the Pro job checks too
for (const p of pre) console.error(`✗ preflight ${p.id}: ${p.what}\n  fix: ${p.fix}`);
if (pre.length) process.exit(2);
// One run on this machine at a time: it uses every core.
const LOCK = join(tmpdir(), 'studio-reel-journeys.lock');
if (existsSync(LOCK)) {
  const other = +readFileSync(LOCK, 'utf8');
  let alive = true; try { process.kill(other, 0); } catch { alive = false; }
  if (alive) { console.error(`✗ another journeys run (pid ${other}) is using this machine. Wait for it.`); process.exit(2); }
}
writeFileSync(LOCK, String(process.pid));
process.on('exit', () => rmSync(LOCK, { force: true }));
mkdirSync(EV, { recursive: true });
const TRANSCRIPT = join(EV, 'transcript.txt'), results = [];
const log = s => appendFileSync(TRANSCRIPT, s + '\n');

// A command as the user types it. Returns { code, out }; the transcript keeps every line.
function node(...args) {
  log(`$ node ${args.join(' ')}`);
  const r = run('node', args, { capture: true });
  const out = (r.stdout || '') + (r.stderr || ''); log(out);
  return { code: r.status, out };
}
const has = (r, re, what = re) => { if (!(re instanceof RegExp ? re.test(r.out) : r.out.includes(re))) throw new Error(`expected ${what}`); return r; };
const ok = r => { if (r.code !== 0) throw new Error(`exit ${r.code}`); return r; };
const no = r => { if (r.code === 0) throw new Error('expected a failure, got exit 0'); return r; };
const job = f => JSON.parse(readFileSync(join(f, 'job.json'), 'utf8'));
const st = (f, s) => job(f).steps.find(x => x.name === s);
const eq = (a, b, what) => { if (a !== b) throw new Error(`${what}: ${a} is not ${b}`); };
const edit = (f, from, to) => { const t = readFileSync(f, 'utf8'); if (!t.includes(from)) throw new Error(`${f} has no ${from}`); writeFileSync(f, t.replace(from, to)); };
const copy = (from = FILM) => { rmSync(COPY, { recursive: true, force: true }); cpSync(from, COPY, { recursive: true, filter: s => !s.endsWith('/out') }); return COPY; };

let feature = '';
async function step(label, fn) {
  try { await fn(); results.push({ feature, label, ok: true }); console.log(`ok: ${feature} · ${label}`); log(`ok: ${label}`); }
  catch (e) { results.push({ feature, label, ok: false, why: e.message }); console.log(`FAIL: ${feature} · ${label}: ${e.message}`); log(`FAIL: ${label}: ${e.message}`); }
}
const SKIP = (label, why) => { results.push({ feature, label, skipped: why }); console.log(`skip: ${feature} · ${label}: ${why}`); log(`skip: ${label}: ${why}`); };
const clean = () => { for (const f of [FILM, TEST, COPY]) rmSync(f, { recursive: true, force: true }); };

const JOURNEYS = {
  async setup() {
    await step('doctor is all ✓, exit 0', () => has(ok(node('kit/studio.mjs', 'doctor')), 'All good.'));
    await step('a second install keeps the test render and the packages', () => has(has(ok(node('kit/studio.mjs', 'install')), 'already installed'), 'passed before'));
    await step('the verify doctor sees the tools and a GPU', () => has(ok(node(DRAFT, 'doctor')), 'page opens, READY, GPU:'));
  },
  async 'new-film'() {
    await step('new makes a film', () => has(ok(node(MAKE, 'new', 'verify-run')), `✓ ${FILM}/ ready`));
    await step('its name is set', () => { if (!readFileSync(`${FILM}/src/config.js`, 'utf8').includes("name: 'verify-run'")) throw new Error('name not set'); });
    await step('job.json starts with script running', () => eq(st(FILM, 'script').status, 'running', 'script'));
    await step('an existing film is refused', () => has(no(node(MAKE, 'new', 'verify-run')), 'already exists'));
    await step('a bad name is refused', () => has(no(node(MAKE, 'new', 'Bad_Name')), 'usage:'));
    await step('the presenter is the starter one, never kai-v3', () => { if (!existsSync(`${FILM}/src/character.js`) || readFileSync(`${FILM}/index.html`, 'utf8').includes('kai-v3')) throw new Error('wrong presenter'); });
  },
  async voice() {
    await step('vo: rules pass, every line transcribes back', () => has(has(ok(node(MAKE, FILM, 'vo')), 'voice rules pass'), 'mismatches: 0'));
    await step('it writes the timings', () => { for (const f of ['vo/vo.wav', 'vo/vo.json', 'src/vo.js', 'vo/word_times.txt']) if (!existsSync(join(FILM, f))) throw new Error(`${f} missing`); });
  },
  async 'sound-mix'() {
    await step('audio: −14.0 LUFS mix', () => has(ok(node(MAKE, FILM, 'audio')), /reel-audio\.wav.*-14\.0 LUFS/));
    await step('ffmpeg measures −14 LUFS on the file', () => {
      const r = run('ffmpeg', ['-hide_banner', '-nostats', '-i', `${FILM}/assets/reel-audio.wav`, '-af', 'ebur128=peak=true', '-f', 'null', '-'], { capture: true });
      const I = +[...(r.stderr || '').matchAll(/I:\s+(-?[\d.]+) LUFS/g)].pop()?.[1]; log(`measured ${I} LUFS`);
      if (!(Math.abs(I + 14) <= .5)) throw new Error(`${I} LUFS`);
    });
  },
  async chapters() {
    await step('the draft passes', () => has(ok(node(DRAFT, FILM)), 'draft verify PASSED'));
    await step('the evidence is kept', () => { for (const f of ['draft.mp4', 'sheet.jpg', 'report.json']) cpSync(`${FILM}/out/verify/${f}`, join(EV, f)); });
    const hook = 'src/ch/c1_hook.js', breaks = [
      ['an undefined helper stops the draft', hook, 'set(t);', 'set(t); noSuchHelper();', 'noSuchHelper is not defined'],
      ['a word nobody says fails it', hook, "const T1 = vo('Clawd')", "vo('NOT_SPOKEN'); const T1 = vo('Clawd')", 'NOT_SPOKEN'],
      ['a scene that draws nothing fails it', hook, "chapter('hook', 0, END, [[0, t => {", "chapter('hook', 0, END, [[0, t => { return;", /✗ no empty scene/],
      ['a presenter option that does not exist fails it', 'src/character.js', "hair: 'curly'", "hair: 'mohawk'", '[character] hair'],
    ];
    for (const [label, file, from, to, want] of breaks) await step(label, () => { const c = copy(); edit(join(c, file), from, to); has(no(node(DRAFT, c)), want); });
  },
  async 'job-json'() {
    await step('voice, audio and draft are done, the draft files in outputs', () => { for (const s of ['voice', 'audio', 'draft']) eq(st(FILM, s).status, 'done', s); if (!job(FILM).outputs.some(f => f.endsWith('draft.mp4'))) throw new Error('no draft.mp4 in outputs'); });
    await step('a done step has started and ended', () => { const s = st(FILM, 'draft'); if (!s.started || !s.ended) throw new Error(JSON.stringify(s)); });
    await step('--change is stored, a new deliver clears it', () => {
      ok(node('core/job.mjs', FILM, 'deliver', 'running')); ok(node('core/job.mjs', FILM, 'deliver', 'done', '--change=hook shorter'));
      eq(job(FILM).change, 'hook shorter', 'change'); ok(node('core/job.mjs', FILM, 'deliver', 'running')); eq(job(FILM).change, undefined, 'change');
    });
    await step('an unknown preset is refused', () => has(no(node('core/job.mjs', FILM, 'script', 'done', '--preset=nope')), 'unknown preset'));
    await step('a tool that fails marks its step failed', () => { const c = copy(); rmSync(`${c}/vo/vo.json`); no(node(MAKE, c, 'audio')); eq(st(c, 'audio').status, 'failed', 'audio'); });
    await step('the unit tests pass (campaign, the literal file)', () => ok(node('--test', 'test/unit/job.test.mjs')));
  },
  async 'full-render'() {
    await step('a test-preset film gets its voice and mix', () => { ok(node(MAKE, 'new', 'verify-run-test', '--preset=test')); ok(node(MAKE, TEST, 'vo', 'audio')); });
    await step('killing a render leaves the step running with its pid', async () => {
      const p = start('node', [MAKE, TEST, 'render'], { stdio: 'ignore' });
      for (let i = 0; i < 300 && st(TEST, 'render').status !== 'running'; i++) await new Promise(r => setTimeout(r, 100));
      const gone = new Promise(r => p.on('close', r)); p.kill(); await gone;
      eq(st(TEST, 'render').status, 'running', 'render'); eq(st(TEST, 'render').pid, p.pid, 'pid');
      // the kill leaves video.mjs drawing and holding its lock (features/job-json.md): stop it, or the next render is refused
      const lock = `${TEST}/out/video.mp4.lock`;
      for (let i = 0; i < 100 && !existsSync(lock); i++) await new Promise(r => setTimeout(r, 100));
      if (existsSync(lock)) { try { process.kill(+readFileSync(lock, 'utf8')); } catch {} for (let i = 0; i < 100 && existsSync(lock); i++) await new Promise(r => setTimeout(r, 100)); rmSync(lock, { force: true }); }
    });
    await step('test preset: 270×480 at 12 fps, verified', () => has(has(ok(node(MAKE, TEST, 'render', 'verify')), 'preset test: 270×480 at 12 fps'), '✓ 270×480 at 12 fps'));
    await step('ffprobe agrees', () => { const r = run('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'stream=width,height,r_frame_rate', '-of', 'csv=p=0', `${TEST}/verify-run-test.mp4`], { capture: true }); log(r.stdout); eq(r.stdout.trim(), '270,480,12/1', 'ffprobe'); });
    await step('no preset: medium 720×1280 MP4 and cover, every check ✓', () => { if (!existsSync(join(FILM, 'assets/reel-audio.wav'))) ok(node(MAKE, FILM, 'vo', 'audio')); has(ok(node(MAKE, FILM, 'render', 'verify')), '✓ 720×1280 at'); for (const f of ['verify-run.mp4', 'verify-run-cover.png']) if (!existsSync(join(FILM, f))) throw new Error(`${f} missing`); });
    await step('full without the user\'s go is refused', () => {
      const saved = process.env.REEL_PRESET; process.env.REEL_PRESET = 'full';
      try { has(no(node(MAKE, FILM, 'render')), "needs the user's go"); } finally { if (saved === undefined) delete process.env.REEL_PRESET; else process.env.REEL_PRESET = saved; }
    });
    if (!argv.includes('--full')) return SKIP('full 1080×1920 render', 'only with --full and the user\'s go');
    await step('full: 1080×1920 MP4 and cover, every check ✓', () => { ok(node('core/approve-full.mjs', FILM, '--by', 'journeys --full')); process.env.REEL_PRESET = 'full'; try { ok(node(MAKE, FILM, 'render', 'verify')); } finally { delete process.env.REEL_PRESET; } for (const f of ['verify-run.mp4', 'verify-run-cover.png']) if (!existsSync(join(FILM, f))) throw new Error(`${f} missing`); });
  },
};

const only = flag('only')?.split(','), order = Object.keys(JOURNEYS).filter(j => !only || only.includes(j));
if (!only) clean();
for (feature of order) { console.log(`--- ${feature}`); log(`\n=== ${feature}`); await JOURNEYS[feature](); }

const failed = results.filter(r => r.ok === false), skipped = results.filter(r => r.skipped);
writeFileSync(join(EV, 'summary.json'), JSON.stringify({ run: RUN, pass: !failed.length, results }, null, 1));
if (!only) clean();

// Evidence outlives the worktree; never copied in the main checkout.
if (statSync('.git').isFile()) {   // a worktree's .git is a file naming its git dir
  const head = readFileSync(join(readFileSync('.git', 'utf8').replace('gitdir:', '').trim(), 'HEAD'), 'utf8').trim();
  const dest = join(homedir(), '.claude/orchestrate/proof/evidence', head.replace('ref: refs/heads/', '').replaceAll('/', '-'), RUN);
  mkdirSync(dest, { recursive: true }); cpSync(EV, dest, { recursive: true }); console.log(`evidence kept: ${dest}`);
}
console.log(`${failed.length ? '✗' : '✓'} ${results.length - failed.length - skipped.length} ok, ${failed.length} failed, ${skipped.length} skipped · ${EV}`);
process.exit(failed.length ? 1 : 0);
