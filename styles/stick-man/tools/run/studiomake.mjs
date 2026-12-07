// The studio's "Make the video": the film as it is now (film.json, hand/*.js, vo/, bible/, audio/) goes to the Mac Pro as
// films/<id>, one projob gpu job renders it at 720x1280 there, and the mp4 comes back to <root>/films/<film>/renders/<id>-720p.mp4.
// A job's state is one file, <root>/films/_make/<id>/state.json, written at every step, so a restarted server reads it again.
//   node styles/stick-man/tools/run/studiomake.mjs start films/<name>    prints the id; the work goes on in a detached child
//   node styles/stick-man/tools/run/studiomake.mjs status <id>           the state as JSON
// The Pro renders the root's HEAD commit (fetched from origin, or sent as a git bundle when it is not pushed); the film's own
// files travel with the job.
import fs from 'node:fs'; import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { PRO } from '../../../../tools/run/slicegate.mjs';

const SELF = fileURLToPath(import.meta.url), W = 720, H = 1280, POLL_MS = 5000, GIVE_UP_MIN = 45;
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
const ssh = (cmd, t) => sh('ssh', ['-o', 'ConnectTimeout=15', PRO.host, `export PATH=/opt/homebrew/bin:/usr/local/bin:$PATH; cd ~/${PRO.repo} && ${cmd}`], t);

export async function startMake({ root, film }) {
  const name = path.basename(film), src = path.join(root, 'films', name);
  if (!fs.existsSync(path.join(src, 'film.json'))) throw new Error(`${src}/film.json is missing`);
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const id = `make-${String(d.getFullYear()).slice(2)}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-${Math.random().toString(16).slice(2, 4)}`;
  fs.mkdirSync(jobDir(root, id), { recursive: true });
  write(root, id, { id, film: `films/${name}`, state: 'sending', pct: 0, started: Date.now(), line: 'packing the film' });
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
  if (s.frames) out.frames = s.frames;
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
// the detached child: send, queue, watch, fetch
async function runJob(root, id) {
  const s0 = read(root, id), name = path.basename(s0.film), src = path.join(root, s0.film), set = patch => write(root, id, patch);
  try {
    const sha = sh('git', ['-C', root, 'rev-parse', 'HEAD']).trim();
    const F = JSON.parse(fs.readFileSync(path.join(src, 'film.json'), 'utf8'));
    const [f0, f1] = frameRange(F), total = f1 - f0 + 1;
    // the snapshot: the film's own module paths point at films/<id>, so this render never reads another job's or the Pro's copy
    const snap = path.join(jobDir(root, id), 'snap'), mine = new RegExp(`/films/${name}/`, 'g'), to = `/films/${id}/`;
    fs.rmSync(snap, { recursive: true, force: true }); fs.mkdirSync(path.join(snap, 'hand'), { recursive: true });
    fs.writeFileSync(path.join(snap, 'film.json'), fs.readFileSync(path.join(src, 'film.json'), 'utf8').replace(mine, to));
    for (const f of fs.readdirSync(path.join(src, 'hand')).filter(f => f.endsWith('.js')))
      fs.writeFileSync(path.join(snap, 'hand', f), fs.readFileSync(path.join(src, 'hand', f), 'utf8').replace(mine, to));
    for (const d of ['vo', 'bible', 'audio']) if (fs.existsSync(path.join(src, d))) fs.cpSync(path.join(src, d), path.join(snap, d), { recursive: true });
    // a HEAD not on origin travels as a bundle over origin/main beside the film, so the studio renders the commit it runs
    const pushed = !!sh('git', ['-C', root, 'branch', '-r', '--contains', sha]).trim();
    if (!pushed) sh('git', ['-C', root, 'bundle', 'create', path.join(snap, 'head.bundle'), 'HEAD', '--not', 'origin/main']);
    // film.json's sound lane builds the mix when the film has none saved (tools/run/filmmix.mjs); no audio assets = no mix, as before
    if (F.sound && !fs.existsSync(path.join(src, 'audio', 'mix.wav'))) {
      const { mixPlan } = await import('./filmmix.mjs'), p = mixPlan(snap, 'audio/mix.wav');
      if (!p.missing.length) { fs.mkdirSync(path.join(snap, 'audio'), { recursive: true }); sh('ffmpeg', p.argv, 600); }
    }
    const mix = fs.existsSync(path.join(snap, 'audio', 'mix.wav')) || fs.existsSync(path.join(src, 'audio', 'mix.wav')) ? ['--audio', `films/${id}/audio/mix.wav`] : [];
    set({ line: `sending ${total} frames of ${name} to the Pro`, pct: 1, frames: [0, total], sha });
    ssh(`mkdir -p films/${id}`, 60);
    sh('rsync', ['-a', '--exclude', 'take.mp3', `${snap}/`, `${PRO.host}:${PRO.repo}/films/${id}/`], 600);
    set({ state: 'queued', pct: 5, line: 'filing the render on the Pro queue' });
    ssh(`git fetch -q origin ${pushed ? sha : `main && git fetch -q films/${id}/head.bundle HEAD:refs/studio/${id}`} && node tools/run/projob.mjs add --id ${id} --kind gpu --sha ${sha} --film ${id} --by studio -- node styles/stick-man/tools/render/shot.mjs --film films/${id} --frames ${f0}-${f1} --mp4 '{out}/film.mp4' ${mix.join(' ')} --pad-audio 1 --w ${W} --h ${H}`, 120);
    const job = `films/${id}/jobs/${id}`;
    for (;;) {
      await new Promise(r => setTimeout(r, POLL_MS));
      let o;
      try { o = ssh(`cd ${job} && { test -e DONE && echo "END DONE $(cat DONE)"; test -e FAILED && echo "END FAILED $(cat FAILED)"; test -e run.log && { echo RUN; grep '^frame ' run.log | tail -1; echo "LAST $(tail -1 run.log)"; }; true; }`, 30); }
      catch (e) { set({ line: `Pro not answering (${e.message}), trying again` }); continue; }
      const end = o.match(/^END (DONE|FAILED) (.*)$/m), fr = o.match(/^frame (\d+)$/m), last = (o.match(/^LAST (.*)$/m)?.[1] || '').replace(/^\[projob [^\]]+\]\s*/, '');
      const done = fr ? Math.min(total, Number(fr[1]) - f0 + 1) : 0;
      if (end?.[1] === 'FAILED') throw new Error(`render failed on the Pro: ${end[2]} (log ${PRO.host}:~/${PRO.repo}/${job}/run.log); last line: ${last}`);
      if (end) break;
      if (/^RUN$/m.test(o)) set({ state: 'running', frames: [done, total], pct: 5 + Math.floor(90 * done / total), line: fr ? `frame ${done} of ${total}` : 'the Pro is opening the film' });
      if (Date.now() - s0.started > GIVE_UP_MIN * 60e3) throw new Error(`no end after ${GIVE_UP_MIN} min (${PRO.host}:~/${PRO.repo}/${job})`);
    }
    set({ state: 'fetching', pct: 96, frames: [total, total], line: 'copying the mp4 back from the Pro' });
    const mp4 = path.join(src, 'renders', `${id}-720p.mp4`);
    fs.mkdirSync(path.dirname(mp4), { recursive: true });
    sh('rsync', ['-a', `${PRO.host}:${PRO.repo}/${job}/out/film.mp4`, mp4 + '.part'], 600);
    fs.renameSync(mp4 + '.part', mp4);
    set({ state: 'done', pct: 100, mp4, ended: Date.now(), line: `${path.relative(root, mp4)}, ${(fs.statSync(mp4).size / 1e6).toFixed(1)} MB` });
  } catch (e) {
    set({ state: 'failed', error: e.message, ended: Date.now(), line: e.message.split('\n')[0] });
    process.exitCode = 1;
  }
}

if (process.argv[1] === SELF) {
  const [cmd, a, b] = process.argv.slice(2), root = path.resolve(SELF, '../../../../..');
  if (cmd === 'start' && a) console.log((await startMake({ root, film: a })).id);
  else if (cmd === 'status' && a) console.log(JSON.stringify(makeStatus({ root, id: a })));
  else if (cmd === 'run' && b) await runJob(a, b);
  else { console.error('usage: studiomake.mjs start films/<name> | status <id>'); process.exit(2); }
}
