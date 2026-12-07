// journeys.mjs: every feature in features/ driven for real, one after another. Run from the library root:
//   node .claude/skills/verify/journeys.mjs [run-id] [--only=setup,stick-sample]
// Each step prints `ok:` or `FAIL:`; exit 1 when any failed. Writes films/verify-evidence/<run-id>/: transcript.txt,
// summary.json and stick-sample.mp4, 2 s of the stick-man sample rendered from a zip built from this worktree.
// In a worktree the evidence is also copied to ~/.claude/orchestrate/proof/evidence/<branch>/<run-id>/.
import { appendFileSync, cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { homedir, hostname, tmpdir } from 'node:os';
import { readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { run } from '../../../kit/env.mjs';
import { facts, journeyChecks, problems } from '../../../tools/run/preflight.mjs';
import { blankFrames, ffmpegArgs, verdict } from '../../../tools/run/picturecheck.mjs';

const argv = process.argv.slice(2), pos = argv.filter(a => !a.startsWith('--'));
const flag = k => argv.find(a => a.startsWith(`--${k}=`))?.split('=')[1];
const USAGE = 'usage: node .claude/skills/verify/journeys.mjs [run-id] [--only=setup,stick-sample,studio-open,...]';
const unknown = argv.filter(a => a.startsWith('-') && !a.startsWith('--only='));
if (unknown.length) { console.error(unknown.some(a => a === '--help' || a === '-h') ? USAGE : `✗ unknown flag ${unknown.join(' ')}\n${USAGE}`); process.exit(unknown.every(a => a === '--help' || a === '-h') ? 0 : 2); }
const RUN = pos[0] || new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
const FILMS = resolve('films'), EV = join(FILMS, 'verify-evidence', RUN);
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

let feature = '';
async function step(label, fn) {
  try { await fn(); results.push({ feature, label, ok: true }); console.log(`ok: ${feature} · ${label}`); log(`ok: ${label}`); }
  catch (e) { results.push({ feature, label, ok: false, why: e.message }); console.log(`FAIL: ${feature} · ${label}: ${e.message}`); log(`FAIL: ${label}: ${e.message}`); }
}
const SKIP = (label, why) => { results.push({ feature, label, skipped: why }); console.log(`skip: ${feature} · ${label}: ${why}`); log(`skip: ${label}: ${why}`); };

const JOURNEYS = {
  async setup() {
    await step('doctor is all ✓, exit 0', () => has(ok(node('kit/studio.mjs', 'doctor')), 'All good.'));
  },
  async 'stick-sample'() {
    const BOX = join(tmpdir(), `stick verify ${RUN}`), KIT = join(BOX, 'kaiships-studio'), CLIP = 'films/stick-sample/out/verify.mp4';
    const inKit = (...a) => { log(`$ (kit) node ${a.join(' ')}`); const r = run('node', a, { capture: true, cwd: KIT }); const out = (r.stdout || '') + (r.stderr || ''); log(out); return { code: r.status, out }; };
    await step('the zip builds from this worktree and unzips into a folder with a space in its path', () => {
      rmSync(BOX, { recursive: true, force: true }); mkdirSync(BOX, { recursive: true });
      const zip = /→ (.*kaiships-studio-stick-.*\.zip)/.exec(has(ok(node('release/build.mjs', '--worktree', '--out', join(BOX, 'dist'))), /✓ stick: .* every check passed/).out)[1];
      ok(node('-e', `const z=require('node:child_process').spawnSync('python3',['-m','zipfile','-e',process.argv[1],process.argv[2]],{stdio:'inherit'});process.exit(z.status)`, zip, BOX));
      if (!existsSync(join(KIT, 'START-stick-man.md'))) throw new Error('START-stick-man.md is not in the zip');
      for (const l of ['node_modules', '.pixi']) symlinkSync(realpathSync(resolve(l)), join(KIT, l));
    });
    await step('START-stick-man step 2: the sample film, 2 s of it rendered with its voice', () => {
      has(ok(inKit('styles/stick-man/tools/pack/new.mjs', '--sample')), 'the sample reel');
      has(ok(inKit('styles/stick-man/tools/pack/render.mjs', '--film', 'films/stick-sample', '--size', '540', '--frames', '0-59', '--mp4', CLIP)), '60 frames, 540x960');
      const p = run('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type', '-of', 'csv=p=0', join(KIT, CLIP)], { capture: true });
      if (!/video/.test(p.stdout) || !/audio/.test(p.stdout)) throw new Error(`no video and audio in ${CLIP}: ${p.stdout}`);
      const pic = blankFrames(run('ffmpeg', ffmpegArgs(join(KIT, CLIP)), { capture: true }).stdout || '');
      log(verdict(CLIP, pic)); if (pic.fail) throw new Error(verdict(CLIP, pic));
      cpSync(join(KIT, CLIP), join(EV, 'stick-sample.mp4'));
    });
    rmSync(BOX, { recursive: true, force: true });
  },
};

// A feature folder with a run.mjs (features/studio-open/run.mjs ...) is a journey of its own: --only=studio-open runs it, its ROW lines
// are the steps (a missed budget is a FAIL with the real number), and its evidence goes to <evidence>/<name>/.
const FEATURES = resolve('.claude/skills/verify/features');
for (const d of existsSync(FEATURES) ? readdirSync(FEATURES) : []) {
  if (!existsSync(join(FEATURES, d, 'run.mjs'))) continue;
  JOURNEYS[d] = async () => {
    const r = node(join(FEATURES, d, 'run.mjs'), '--out', join(EV, d));
    const rows = r.out.split('\n').filter(l => l.startsWith('ROW '));
    if (!rows.length) await step('run.mjs printed its ROW lines', () => { throw new Error(`exit ${r.code}, no ROW line`); });
    for (const l of rows) { const [, , metric, budget, measured, pass] = l.split(' '); await step(`${metric} budget ${budget}, measured ${measured}`, () => { if (pass !== 'pass') throw new Error(`measured ${measured}, budget ${budget}`); }); }
  };
}
const only = flag('only')?.split(','), order = Object.keys(JOURNEYS).filter(j => !only || only.includes(j));
for (feature of order) { console.log(`--- ${feature}`); log(`\n=== ${feature}`); await JOURNEYS[feature](); }

const failed = results.filter(r => r.ok === false), skipped = results.filter(r => r.skipped);
writeFileSync(join(EV, 'summary.json'), JSON.stringify({ run: RUN, pass: !failed.length, results }, null, 1));

// Evidence outlives the worktree; never copied in the main checkout.
if (statSync('.git').isFile()) {   // a worktree's .git is a file naming its git dir
  const head = readFileSync(join(readFileSync('.git', 'utf8').replace('gitdir:', '').trim(), 'HEAD'), 'utf8').trim();
  const dest = join(homedir(), '.claude/orchestrate/proof/evidence', head.replace('ref: refs/heads/', '').replaceAll('/', '-'), RUN);
  mkdirSync(dest, { recursive: true }); cpSync(EV, dest, { recursive: true }); console.log(`evidence kept: ${dest}`);
}
console.log(`${failed.length ? '✗' : '✓'} ${results.length - failed.length - skipped.length} ok, ${failed.length} failed, ${skipped.length} skipped · ${EV}`);
process.exit(failed.length ? 1 : 0);
