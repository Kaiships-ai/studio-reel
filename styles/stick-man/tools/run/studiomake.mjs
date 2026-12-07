// The studio's "Make the video": the film as it is now (film.json, hand/*.js, vo/, bible/, audio/) goes to the Mac Pro as
// films/<id>, one projob gpu job renders it there at the size picked (SIZES), the whole film or one range of it, and the mp4 comes back to
// <root>/films/<film>/renders/<id>-<size>.mp4.
// A job's state is one file, <root>/films/_make/<id>/state.json, written at every step, so a restarted server reads it again.
//   node styles/stick-man/tools/run/studiomake.mjs start films/<name> [720p|1080p|480p|360p] [f0-f1]   prints the id; the work goes on in a detached child
//   node styles/stick-man/tools/run/studiomake.mjs status <id>           the state as JSON
// The Pro renders the root's HEAD commit (fetched from origin, or sent as a git bundle when it is not pushed); the film's own
// files travel with the job.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PRO } from '../../../../tools/run/slicegate.mjs';

const SELF = fileURLToPath(import.meta.url), POLL_MS = 3000;
export const workersOf = env => { const n = Number(env.STUDIO_WORKERS); return Number.isInteger(n) && n >= 1 && n <= 6 ? n : 3; };
export const STEP_ORDER = ['pack', 'send', 'queued', 'picked', 'checkout', 'browser', 'build', 'render', 'encode', 'fetch'];
export function proSteps(text, skew = 0) {
  const out = {};
  for (const m of String(text).matchAll(/^STEP ([a-z]+) (\d+)$/gm)) if (STEP_ORDER.includes(m[1])) out[m[1]] = Number(m[2]) + skew;
  return out;
}
export function stepSeconds(started, steps = {}) {
  const out = {}; let prev = started;
  for (const k of STEP_ORDER) if (Number.isFinite(steps[k])) { const at = Math.max(prev, steps[k]); out[k] = Math.round((at - prev) / 100) / 10; prev = at; }
  return out;
}
// the dialog's four sizes: 1080p is the full-quality render (Kai's own go: the job records it); the two small ones use the proof look
export const SIZES = {
  '1080p': { w: 1080, h: 1920, kaiOk: true, giveUpMin: 120, timeoutMin: 120 },
  '720p': { w: 720, h: 1280, giveUpMin: 45 },
  '480p': { w: 480, h: 854, query: 'q=proof', giveUpMin: 45 },
  '360p': { w: 360, h: 640, query: 'q=proof', giveUpMin: 45 },
};
const jobDir = (root, id) => path.join(root, 'films', '_make', id);
const stateFile = (root, id) => { if (!/^make-[\w-]+$/.test(String(id))) throw new Error(`bad make id ${id}`); return path.join(jobDir(root, id), 'state.json'); };
const read = (root, id) => JSON.parse(fs.readFileSync(stateFile(root, id), 'utf8'));
function write(root, id, patch) {
  const f = stateFile(root, id), s = { ...(fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}), ...patch };
  fs.writeFileSync(f + '.tmp', JSON.stringify(s, null, 1) + '\n'); fs.renameSync(f + '.tmp', f);
  return s;
}
function sh(cmd, args, t = 120, opts = {}) {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: t * 1000, ...opts });
  if (r.status !== 0) throw new Error(`${cmd} ${args[0]}: ${(r.stderr || r.error?.message || `exit ${r.status}`).trim().split('\n').slice(-2).join(' ')}`);
  return r.stdout;
}
export const SSH_OPTS = ['-o', 'ConnectTimeout=15', '-o', 'ControlMaster=auto', '-o', `ControlPath=${path.join(os.homedir(), '.ssh', 'studio-%C')}`, '-o', 'ControlPersist=120'];
const ssh = (cmd, t) => sh('ssh', [...SSH_OPTS, PRO.host, `export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; cd ~/${PRO.repo} && ${cmd}`], t);

export const cacheDir = name => {
  if (!/^[\w.-]+$/.test(String(name)) || name.startsWith('.')) throw new Error(`bad film name ${name}`);
  return `films/_cache/${name}`;
};
export const syncArgs = (snap, name) => ['-azc', '--delete', '--exclude', 'take.mp3', '-e', ['ssh', ...SSH_OPTS].join(' '),
  '--rsync-path', `mkdir -p ${PRO.repo}/${cacheDir(name)} && rsync`, `${snap}/`, `${PRO.host}:${PRO.repo}/${cacheDir(name)}/`];
export const stageCommand = (name, id) => {
  const sed = `sed -i.sedbak 's#/films/${String(name).replace(/\./g, '\\.')}/#/films/${id}/#g'`, dir = `films/${id}`;
  return `rm -rf ${dir} && { cp -cRp ${cacheDir(name)} ${dir} 2>/dev/null || { rm -rf ${dir}; cp -Rp ${cacheDir(name)} ${dir}; }; } && ${sed} ${dir}/film.json && find ${dir}/hand -name '*.js' -exec ${sed} {} + && find ${dir} -name '*.sedbak' -delete`;
};
const lockSend = async (root, name) => {
  const dir = path.join(root, 'films', '_make', `.send-${name}.lock`);
  for (;;) {
    try { fs.mkdirSync(dir); return () => fs.rmSync(dir, { recursive: true, force: true }); }
    catch (e) {
      if (e.code !== 'EEXIST') throw e;
      const age = Date.now() - (fs.statSync(dir, { throwIfNoEntry: false })?.mtimeMs ?? Date.now());
      if (age > 15 * 60e3) fs.rmSync(dir, { recursive: true, force: true });
      await new Promise(r => setTimeout(r, 1000));
    }
  }
};

export async function startMake({ root, film, size = '720p', range = null }) {
  const plan = makePlan(JSON.parse(fs.readFileSync(path.join(root, 'films', path.basename(film), 'film.json'), 'utf8')), { size, range });
  const name = path.basename(film), src = path.join(root, 'films', name);
  if (!fs.existsSync(path.join(src, 'film.json'))) throw new Error(`${src}/film.json is missing`);
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const id = `make-${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-${Math.random().toString(16).slice(2, 4)}`;
  fs.mkdirSync(jobDir(root, id), { recursive: true });
  write(root, id, { id, film: `films/${name}`, state: 'sending', pct: 0, started: Date.now(), line: 'packing the film', size, range: plan.range, moment: !plan.whole, kaiOk: !!plan.kaiOk });
  const log = fs.openSync(path.join(jobDir(root, id), 'runner.log'), 'a');
  const child = spawn(process.execPath, [SELF, 'run', root, id], { cwd: root, detached: true, stdio: ['ignore', log, log] });
  child.unref(); fs.closeSync(log);
  write(root, id, { pid: child.pid });
  return { id };
}

export function makeStatus({ root, id }) {
  let s = read(root, id);
  const live = !['done', 'failed'].includes(s.state);
  if (live && s.pid && !alive(s.pid)) s = write(root, id, { state: 'failed', error: `the make process (pid ${s.pid}) stopped`, ended: Date.now() });
  const out = { id, state: s.state, pct: s.pct, wall_s: Math.round(((s.ended || Date.now()) - s.started) / 1000), line: s.line };
  out.size = s.size; out.range = s.range; if (s.kaiOk) out.kaiOk = true;
  if (s.frames) out.frames = s.frames;
  if (s.steps) out.steps_s = stepSeconds(s.started, s.steps);
  if (s.proStats) out.proStats = s.proStats;
  if (s.mp4) out.mp4 = s.mp4;
  if (s.error) out.error = s.error;
  return out;
}
const alive = pid => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };

// the first and last frame of a film, from film.json (untrusted: they go into a shell command on the Pro, so only whole numbers pass)
export function frameRange(F) {
  const f0 = F.acts?.[0]?.frames?.[0], f1 = F.acts?.at(-1)?.frames?.[1];
  if (!Number.isInteger(f0) || !Number.isInteger(f1) || f0 < 0 || f0 > f1) throw new Error(`film.json frames are not a whole-number range: ${JSON.stringify([f0, f1])}`);
  return [f0, f1];
}
export function makePlan(F, { size = '720p', range = null } = {}) {
  const S = SIZES[size];
  if (!S) throw new Error(`size ${JSON.stringify(size)} is not one of ${Object.keys(SIZES).join(', ')}`);
  const [a, b] = frameRange(F);
  if (range == null) return { ...S, size, range: [a, b], whole: true };
  const [f0, f1] = range;
  if (!Array.isArray(range) || !Number.isInteger(f0) || !Number.isInteger(f1) || f0 < a || f1 > b || f0 > f1) throw new Error(`range ${JSON.stringify(range)} is not whole frames inside ${a}-${b}`);
  return { ...S, size, range: [f0, f1], whole: false };
}
// the detached child: send, queue, watch, fetch
async function runJob(root, id) {
  const s0 = read(root, id), mark = k => set({ steps: { ...read(root, id).steps, [k]: Date.now() } }), name = path.basename(s0.film), src = path.join(root, s0.film), set = patch => write(root, id, patch);
  try {
    const sha = sh('git', ['-C', root, 'rev-parse', 'HEAD']).trim();
    const F = JSON.parse(fs.readFileSync(path.join(src, 'film.json'), 'utf8'));
    const plan = makePlan(F, { size: s0.size, range: s0.range }), [f0, f1] = plan.range, total = f1 - f0 + 1;
    const snap = path.join(jobDir(root, id), 'snap');
    fs.rmSync(snap, { recursive: true, force: true }); fs.mkdirSync(path.join(snap, 'hand'), { recursive: true });
    fs.copyFileSync(path.join(src, 'film.json'), path.join(snap, 'film.json'));
    for (const f of fs.readdirSync(path.join(src, 'hand')).filter(f => f.endsWith('.js'))) fs.copyFileSync(path.join(src, 'hand', f), path.join(snap, 'hand', f));
    for (const d of ['vo', 'bible', 'audio']) if (fs.existsSync(path.join(src, d))) fs.cpSync(path.join(src, d), path.join(snap, d), { recursive: true });
    // a HEAD not on origin travels as a bundle over origin/main beside the film, so the studio renders the commit it runs
    const pushed = !!sh('git', ['-C', root, 'branch', '-r', '--contains', sha]).trim();
    if (!pushed) sh('git', ['-C', root, 'bundle', 'create', path.join(snap, 'head.bundle'), 'HEAD', '--not', 'origin/main']);
    // a saved mix the studio's edits (a sound beat, a line read again) made out of date is mixed again first (tools/run/mixstale.mjs)
    (await import('./mixstale.mjs')).rebuildMix(root, src, snap);
    // film.json's sound lane builds the mix when the film has none saved (tools/run/filmmix.mjs); no audio assets = no mix, as before
    if (F.sound && !fs.existsSync(path.join(src, 'audio', 'mix.wav'))) {
      const { mixPlan } = await import('./filmmix.mjs'), p = mixPlan(snap, 'audio/mix.wav');
      if (!p.missing.length) { fs.mkdirSync(path.join(snap, 'audio'), { recursive: true }); sh('ffmpeg', p.argv, 600); }
    }
    const mix = fs.existsSync(path.join(snap, 'audio', 'mix.wav')) || fs.existsSync(path.join(src, 'audio', 'mix.wav')) ? ['--audio', `films/${id}/audio/mix.wav`] : [];
    mark('pack');
    set({ line: `sending ${total} frames of ${name} to the Pro`, pct: 1, frames: [0, total], sha });
    const unlock = await lockSend(root, name);
    try {
      sh('rsync', syncArgs(snap, name), 600);
      mark('send');
      set({ state: 'queued', pct: 5, line: 'filing the render on the Pro queue' });
      ssh(`${stageCommand(name, id)} && git fetch -q origin ${pushed ? sha : `main && git fetch -q films/${id}/head.bundle HEAD:refs/studio/${id}`} && node tools/run/projob.mjs add --id ${id} --kind gpu${plan.timeoutMin ? ` --timeout ${plan.timeoutMin}` : ''} --sha ${sha} --film ${id} --by studio -- node styles/stick-man/tools/render/shot.mjs --film films/${id} --frames ${f0}-${f1} --mp4 '{out}/film.mp4' ${mix.join(' ')} --pad-audio 1 --w ${plan.w} --h ${plan.h} --workers ${workersOf(process.env)}${plan.query ? ` --query ${plan.query}` : ''}`, 120);
    } finally { unlock(); }
    mark('queued');
    const job = `films/${id}/jobs/${id}`;
    for (;;) {
      await new Promise(r => setTimeout(r, POLL_MS));
      let o; const asked = Date.now();
      try { o = ssh(`cd ${job} && { echo "PRONOW $(perl -MTime::HiRes=time -e 'printf "%d", time * 1000')"; grep -E '^(STEP|STATS) ' run.log; test -e DONE && echo "END DONE $(cat DONE)"; test -e FAILED && echo "END FAILED $(cat FAILED)"; test -e run.log && { echo RUN; grep '^frame ' run.log | tail -1; echo "LAST $(tail -1 run.log)"; }; true; }`, 30); }
      catch (e) { set({ line: `Pro not answering (${e.message}), trying again` }); continue; }
      const proNow = Number(o.match(/^PRONOW (\d+)$/m)?.[1]), skew = Number.isFinite(proNow) ? Math.round((asked + Date.now()) / 2 - proNow) : 0, pro = proSteps(o, skew);
      if (Object.keys(pro).length) set({ steps: { ...pro, ...read(root, id).steps }, proSkewMs: skew, proStats: o.match(/^STATS (.*)$/m)?.[1] });
      const end = o.match(/^END (DONE|FAILED) (.*)$/m), fr = o.match(/^frame (\d+)$/m), last = (o.match(/^LAST (.*)$/m)?.[1] || '').replace(/^\[projob [^\]]+\]\s*/, '');
      const done = fr ? Math.min(total, Number(fr[1]) - f0 + 1) : 0;
      if (end?.[1] === 'FAILED') throw new Error(`render failed on the Pro: ${end[2]} (log ${PRO.host}:~/${PRO.repo}/${job}/run.log); last line: ${last}`);
      if (end) break;
      if (/^RUN$/m.test(o)) set({ state: 'running', frames: [done, total], pct: 5 + Math.floor(90 * done / total), line: fr ? `frame ${done} of ${total}` : 'the Pro is opening the film' });
      if (Date.now() - s0.started > plan.giveUpMin * 60e3) throw new Error(`no end after ${plan.giveUpMin} min (${PRO.host}:~/${PRO.repo}/${job})`);
    }
    set({ state: 'fetching', pct: 96, frames: [total, total], line: 'copying the mp4 back from the Pro' });
    const mp4 = path.join(src, 'renders', `${id}-${plan.size}${s0.moment ? '-moment' : ''}.mp4`);
    fs.mkdirSync(path.dirname(mp4), { recursive: true });
    sh('rsync', ['-a', '-e', ['ssh', ...SSH_OPTS].join(' '), `${PRO.host}:${PRO.repo}/${job}/out/film.mp4`, mp4 + '.part'], 600);
    fs.renameSync(mp4 + '.part', mp4);
    mark('fetch');
    set({ state: 'done', pct: 100, mp4, ended: Date.now(), line: `${path.relative(root, mp4)}, ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB` });
  } catch (e) {
    set({ state: 'failed', error: e.message, ended: Date.now(), line: e.message.split('\n')[0] });
    process.exitCode = 1;
  }
}

if (process.argv[1] === SELF) {
  const [cmd, a, b, c] = process.argv.slice(2), root = path.resolve(SELF, '../../../../..');
  if (cmd === 'start' && a) console.log((await startMake({ root, film: a, size: b || '720p', range: c ? c.split('-').map(Number) : null })).id);
  else if (cmd === 'status' && a) console.log(JSON.stringify(makeStatus({ root, id: a })));
  else if (cmd === 'run' && b) await runJob(a, b);
  else { console.error('usage: studiomake.mjs start films/<name> [size] [f0-f1] | status <id>'); process.exit(2); }
}
