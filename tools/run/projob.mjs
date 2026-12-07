// Mac Pro jobs on pueue (docs/pro-queue.md):
//   node tools/run/projob.mjs add --id <id> --kind gpu|cpu|light|exclusive --sha <sha> --film <film> [--timeout <min>] [--by <who>] [--heavy] -- <cmd> [args, {out} = the job's out folder]
//   node tools/run/projob.mjs status | setup
//   exec <id> (the task) and done <task id> (the daemon's callback): pueued runs these
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, fstatSync, mkdirSync, openSync, readFileSync, readSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync, writeSync } from 'node:fs';
import { constants, homedir, userInfo } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { noGitEnv } from './git-env.mjs';
import { proCheckout, proWorktrees } from './preflight.mjs';

export const GROUPS = { gpu: { parallel: 2, timeout: 30 }, cpu: { parallel: 3, timeout: 60 }, light: { parallel: 2, timeout: 5 }, exclusive: { parallel: 1, timeout: 45 } };
export const SLOTS = Object.entries(GROUPS).flatMap(([g, { parallel }]) => Array.from({ length: parallel }, (_, w) => `${g}-${w}`));
const LINKS = ['films', 'node_modules', '.pixi', '.env', 'core/tts/kokoro-v1.0.onnx', 'core/tts/voices-v1.0.bin'], SELF = fileURLToPath(import.meta.url), GRACE_MS = 15000;
const index = repo => join(repo, 'films/_jobs');
export const jobDir = (repo, id) => join(index(repo), id);
const load = (repo, id) => JSON.parse(readFileSync(join(jobDir(repo, id), 'job.json'), 'utf8'));
const save = (dir, job) => { writeFileSync(join(dir, 'job.json.tmp'), JSON.stringify(job, null, 2) + '\n'); renameSync(join(dir, 'job.json.tmp'), join(dir, 'job.json')); };
const fmt = s => s >= 3600 ? `${Math.floor(s / 3600)}h${Math.floor(s % 3600 / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m${Math.floor(s % 60)}s` : `${Math.floor(s)}s`;
export function call(bin, a, { timeout = 30000, cwd, env = noGitEnv() } = {}) {
  const r = spawnSync(bin, a, { cwd, env: { ...env, GIT_TERMINAL_PROMPT: '0' }, encoding: 'utf8', timeout, maxBuffer: 1 << 28 }), what = `${bin} ${a.join(' ')}`;
  if (r.error?.code === 'ETIMEDOUT') throw new Error(`${what}: timed out after ${timeout / 1000} s`);
  return Object.assign(r, { what });
}
const callAsync = (bin, a, { timeout, cwd, env }) => new Promise((ok, no) => {
  const what = `${bin} ${a.join(' ')}`, p = spawn(bin, a, { cwd, env: { ...env, GIT_TERMINAL_PROMPT: '0' }, stdio: ['ignore', 'pipe', 'pipe'] }), out = { stdout: '', stderr: '' };
  p.stdout.on('data', d => out.stdout += d); p.stderr.on('data', d => out.stderr += d);
  const t = setTimeout(() => { p.kill('SIGKILL'); no(new Error(`${what}: timed out after ${timeout / 1000} s`)); }, timeout);
  p.on('error', e => { clearTimeout(t); no(new Error(`${what}: ${e.message}`)); });
  p.on('close', (code, sig) => { clearTimeout(t); ok({ ...out, status: code ?? 128 + constants.signals[sig], what }); });
});
const must = r => { if (r.status !== 0) throw new Error(`${r.what}: ${(r.stderr || r.error?.message || '').trim()}`); return r.stdout; };
const pueue = (...a) => must(call('pueue', a)), daemon = (run = pueue) => JSON.parse(run('status', '--json'));
const config = () => process.env.PUEUE_CONFIG_PATH || join(homedir(), 'Library/Application Support/pueue/pueue.yml');
const unhooked = () => existsSync(config()) && /projob\.mjs\S* done/.test(readFileSync(config(), 'utf8')) ? '' : `WARNING: ${config()} has no projob callback, so no job ends with DONE or FAILED (docs/pro-queue.md)\n`;
export const stateOf = t => typeof t.status === 'string' ? t.status : Object.keys(t.status)[0];
export const withOut = (args, out) => args.map(a => a.replaceAll('{out}', out));

export function parse(argv) {
  const at = argv.indexOf('--'), cmd = at < 0 ? [] : argv.slice(at + 1);
  const { values: v } = parseArgs({ args: at < 0 ? argv : argv.slice(0, at), strict: true,
    options: { ...Object.fromEntries(['id', 'kind', 'sha', 'film', 'timeout', 'by'].map(k => [k, { type: 'string' }])), heavy: { type: 'boolean' } } });
  const timeout = v.timeout === undefined ? GROUPS[v.kind]?.timeout : Number(v.timeout);
  const bad = [
    !/^[a-z0-9][a-z0-9-]{0,39}$/.test(v.id ?? '') && '--id: [a-z0-9-], at most 40 characters, e.g. c3-hairswap-1405',
    !Object.hasOwn(GROUPS, v.kind ?? '') && `--kind: one of ${Object.keys(GROUPS).join(', ')}`,
    !/^[0-9a-f]{40}$/.test(v.sha ?? '') && '--sha: the full commit (git rev-parse HEAD), pushed to origin',
    !/^(_pr\d+|_kit|[a-z0-9][a-z0-9-]*)$/.test(v.film ?? '') && '--film: a film folder name, _pr<n> or _kit',
    !(timeout > 0 && timeout <= 600) && '--timeout: minutes, over 0 and at most 600',
    v.heavy && !['gpu', 'cpu'].includes(v.kind) && '--heavy: only for --kind gpu or cpu',
    !cmd.length && 'give the command after --',
  ].filter(Boolean);
  if (bad.length) throw new Error(bad.join('\n'));
  return { id: v.id, kind: v.kind, sha: v.sha, film: v.film, timeout, by: v.by || userInfo().username, heavy: !!v.heavy, cmd };
}

export function claim(repo, job) {
  const dir = join(repo, 'films', job.film, 'jobs', job.id);
  mkdirSync(index(repo), { recursive: true });
  try { symlinkSync(relative(index(repo), dir), jobDir(repo, job.id)); } catch (e) { throw e.code === 'EEXIST' ? new Error(`id ${job.id} is taken: ids are never reused`) : e; }
  try { mkdirSync(join(dir, 'out'), { recursive: true }); save(dir, { ...job, out: join(dir, 'out'), added: new Date().toISOString() }); } catch (e) { unlinkSync(jobDir(repo, job.id)); throw e; }
  return dir;
}

export function add(repo, job, run = pueue) {
  const dir = claim(repo, job);
  try { run('add', '-g', job.kind, '-l', job.id, '-w', repo, '-e', '--', process.execPath, SELF, 'exec', job.id); } catch (e) {
    if (/timed out/.test(e.message)) throw new Error(`${e.message}; ${job.id} keeps its claim: check pueue status before you file it again`);
    unlinkSync(jobDir(repo, job.id)); rmSync(dir, { recursive: true, force: true }); throw e;
  }
  return dir;
}

// async, so a stop can reach a git call of the reset like any process of the job
export async function resetSlot(slot, sha, env = noGitEnv(), ms = { git: 60000, fetch: 300000 }) {
  const git = (a, timeout = ms.git) => callAsync('git', a, { cwd: slot, env, timeout });
  rmSync(join(must(await git(['rev-parse', '--absolute-git-dir'])).trim(), 'index.lock'), { force: true });
  if ((await git(['cat-file', '-e', `${sha}^{commit}`])).status !== 0) must(await git(['fetch', '-q', 'origin', sha], ms.fetch));
  for (const a of [['reset', '-q', '--hard'], ['clean', '-ffdxq'], ['checkout', '-q', '--detach', sha]]) must(await git(a));
}

export function linkSlot(repo, slot) {
  const missing = [];
  for (const k of LINKS) {
    rmSync(join(slot, k), { recursive: true, force: true });
    if (!existsSync(join(repo, k))) { missing.push(k); continue; }
    mkdirSync(dirname(join(slot, k)), { recursive: true }); symlinkSync(join(repo, k), join(slot, k));
  }
  return missing.filter(k => k === '.env' || k.startsWith('core/tts/'));
}

export function outcome(t) {
  const r = t.status.Done.result;
  if (r === 'Success') return { file: 'DONE', text: 'exit 0' };
  const [k, v] = typeof r === 'string' ? [r] : Object.entries(r)[0];
  return { file: 'FAILED', text: k === 'Failed' ? `exit ${v}` : [k, v].filter(x => x !== undefined).join(' ') };
}
export const tookOf = d => d.start && d.end ? fmt((Date.parse(d.end) - Date.parse(d.start)) / 1000) : '-';

export function tail(f, n, bytes = 16384) {
  if (!existsSync(f)) return '';
  const fd = openSync(f, 'r');
  try {
    const size = fstatSync(fd).size, buf = Buffer.alloc(Math.min(size, bytes));
    readSync(fd, buf, 0, buf.length, size - buf.length);
    return buf.toString('utf8').trimEnd().split('\n').slice(-n).join('\n');
  } finally { closeSync(fd); }
}

// pueued spawns each task in a process group of its own
export const pgidOf = pid => { const r = spawnSync('ps', ['-o', 'pgid=', '-p', String(pid)], { encoding: 'utf8', timeout: 10000 }), g = Number(r.stdout?.trim()); return r.status === 0 && g > 0 ? g : null; };
export function group(pg) {
  const r = spawnSync('ps', ['-A', '-o', 'pid=,pgid=,stat='], { encoding: 'utf8', timeout: 10000 });
  if (r.error || r.status !== 0) return null;
  const rows = (r.stdout || '').split('\n').map(l => l.trim().split(/\s+/)).filter(row => row.length === 3);
  return rows.filter(([p, g, s]) => Number(g) === pg && !s.startsWith('Z') && ![process.pid, process.ppid, r.pid].includes(Number(p))).map(([p]) => Number(p));
}
// exclusive (timing and perf jobs) runs alone: no gpu, cpu or other exclusive job beside it, and none starts beside it (docs/pro-queue.md).
// pueue marks a task Running before its runner has looked, so two runners that start together would each wait on the other.
// A runner waits on a running job that has started its command (job.json go) or has a lower task id, so the lower id goes first.
const GATED = ['gpu', 'cpu', 'exclusive'];
export function blockers(me, st, go) {
  if (!GATED.includes(me.group)) return [];
  return Object.values(st.tasks).filter(t => t.id !== me.id && stateOf(t) === 'Running' && GATED.includes(t.group)
    && (me.group === 'exclusive' || t.group === 'exclusive') && (go(t) || t.id < me.id)).map(t => t.label ?? `#${t.id}`);
}
const signal = (pids, sig) => { for (const p of pids) try { process.kill(p, sig); } catch (e) { if (e.code !== 'ESRCH') throw e; } };

async function exec(repo, id) {
  const dir = jobDir(repo, id), job = load(repo, id), slotName = `${process.env.PUEUE_GROUP}-${process.env.PUEUE_WORKER_ID}`, slot = join(proWorktrees(), slotName);
  const log = openSync(join(dir, 'run.log'), 'a'), say = s => writeSync(log, `[projob ${new Date().toISOString()}] ${s}\n`), pgid = pgidOf(process.pid);
  writeSync(log, `STEP picked ${Date.now()}\n`);
  say(`${id} · ${job.kind} · ${slotName} · ${job.sha} · ${JSON.stringify(job.cmd)}`);
  if (!SLOTS.includes(slotName)) { say(`worker ${slotName} has no slot (GROUPS gives ${SLOTS.join(' ')}): pueue's limits differ from projob.mjs, run node tools/run/projob.mjs setup`); process.exit(1); }
  if (!pgid) { say('ps gave no answer: the job\'s process group is unknown, so it could not be stopped; the job did not start'); process.exit(1); }
  let child, deadline = 0, ended = false, stopped = false, ownTerms = 0;
  // ps with no answer: the whole group gets the signal, this runner with it (a SIGKILL then ends the job FAILED Killed)
  const send = (pids, sig) => { if (pids) return signal(pids, sig); if (sig === 'SIGTERM') ownTerms++; process.kill(-pgid, sig); };
  const term = () => { deadline ||= Date.now() + GRACE_MS; send(group(pgid), 'SIGTERM'); };
  const kill = (left = group(pgid)) => { if (left?.length !== 0) say(left ? `SIGKILL to ${left.length} processes` : 'ps gave no answer: SIGKILL to the whole process group, this runner with it'); send(left, 'SIGKILL'); };
  const stop = why => { stopped = true; if (deadline || ended) return; say(`${why}: SIGTERM to the job's process group, SIGKILL in 15 s`); term(); setTimeout(kill, GRACE_MS); };
  const finish = (code, what) => {
    if (ended) return;
    ended = true;
    const left = group(pgid);
    say(left?.length === 0 ? what : `${what}; ${left ? `${left.length} processes left` : 'ps gave no answer'}: SIGTERM to the job's process group, SIGKILL in 15 s`);
    if (left?.length !== 0) term();
    setInterval(() => { if (Date.now() < deadline && group(pgid)?.length !== 0) return; kill(); process.exit(stopped ? 143 : code); }, 200);
  };
  process.on('SIGTERM', () => { if (ownTerms) ownTerms--; else stop('SIGTERM'); });
  setTimeout(() => stop(`timeout after ${job.timeout} min`), job.timeout * 60000).unref();
  try {
    if (GATED.includes(job.kind)) {
      let told = '';
      for (;;) {
        const st = daemon(), me = Object.values(st.tasks).find(t => t.label === id), wait = me ? blockers(me, st, t => { try { return !!load(repo, t.label).go; } catch { return false; } }) : [];
        if (!wait.length || stopped) break;
        if (told !== wait.join()) say(`waits for ${wait.join(', ')}: ${job.kind === 'exclusive' ? 'an exclusive job runs alone' : 'an exclusive job runs'}`);
        told = wait.join(); await new Promise(r => setTimeout(r, 2000));
      }
      if (!stopped) save(dir, { ...load(repo, id), go: true });
    }
    await resetSlot(slot, job.sha);
    const missing = linkSlot(repo, slot);
    writeSync(log, `STEP checkout ${Date.now()}\n`);
    const noModel = missing.filter(k => k !== '.env');
    if (missing.includes('.env')) say('no .env in the checkout: the voice providers that need a key are skipped');
    if (noModel.length) say(`no Kokoro model in the checkout (${noModel.join(', ')}): the offline voice will fail`);
  } catch (e) {
    return finish(1, stopped ? `stopped during the slot reset: ${e.message}` : existsSync(slot) ? `slot ${slotName} reset failed, the job did not start: ${e.message}` : `slot ${slot} is missing (node tools/run/projob.mjs setup makes it)`);
  }
  if (stopped) return finish(1, 'stopped during the slot reset, the job did not start');
  save(dir, { ...load(repo, id), slot: slotName });
  child = spawn(job.cmd[0], withOut(job.cmd.slice(1), job.out), { cwd: slot, env: { ...noGitEnv(), JOB_ID: id, JOB_OUT: job.out }, stdio: ['ignore', log, log] });
  if (FANNED.includes(job.kind)) fanLater('start', id, job.heavy);
  child.on('error', e => finish(127, `could not start: ${e.message}`));
  child.on('close', (code, sig) => finish(code ?? 128 + constants.signals[sig], `exit ${code ?? sig}`));
}

// the fan (docs/pro-queue.md): on when a gpu or cpu job starts beside another or is --heavy, off when both groups are empty
const FANNED = ['gpu', 'cpu'];
export function fanNext({ event, running, heavy, last }) {
  if (event === 'start') return (running >= 2 || heavy) && last !== 'on' ? 'on' : 'none';
  return running === 0 && last !== 'off' ? 'off' : 'none';
}
export const fanned = (st, states) => Object.values(st.tasks).filter(t => FANNED.includes(t.group) && states(stateOf(t))).length;
// a fan_error leaves the fan's state unknown, so the next step calls the hook again
export const lastFan = file => { const m = [...tail(file, 1000, 1 << 18).matchAll(/"event":"fan_(on|off|error)"/g)].pop()?.[1]; return m === 'error' ? undefined : m; };
const HOOK = join(homedir(), '.projob/fan');
// its own process and process group: the job runner and the done callback never wait on the lock or the hook
export function fanLater(event, job, heavy, hook = HOOK) {
  if (existsSync(hook)) spawn(process.execPath, [SELF, 'fan', event, job, heavy ? 'heavy' : ''], { detached: true, stdio: 'ignore', env: noGitEnv() }).unref();
}
// one fan step at a time across runners and callbacks: read the state, call the hook, write the line.
// A holder keeps the lock at most ~60 s (pueue status 30 s + hook 30 s), so a waiter waits 150 s and steals a lock over 120 s old.
function locked(dir, f) {
  const lock = join(dir, 'fan.lock'), me = `${process.pid}-${Date.now()}-${Math.random()}`, until = Date.now() + 150000;
  for (;;) {
    try { writeFileSync(lock, me, { flag: 'wx' }); break; } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (Date.now() - (statSync(lock, { throwIfNoEntry: false })?.mtimeMs ?? Date.now()) > 120000) try { renameSync(lock, `${lock}.${me}`); rmSync(`${lock}.${me}`, { force: true }); continue; } catch { continue; }
      if (Date.now() > until) throw new Error(`${lock} held over 150 s`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
  try { return f(); } finally { try { if (readFileSync(lock, 'utf8') === me) unlinkSync(lock); } catch { /* stolen */ } }
}
export function fan(repo, event, { heavy = false, job, reason, run = pueue, hook = HOOK } = {}) {
  if (!existsSync(hook)) return 'none';
  const dir = index(repo), file = join(dir, 'board.jsonl');
  mkdirSync(dir, { recursive: true });
  return locked(dir, () => {
    const st = daemon(run), running = fanned(st, s => s === 'Running');
    const waiting = event === 'start' ? 0 : Object.values(st.tasks).filter(t => FANNED.includes(t.group) && stateOf(t) === 'Queued' && st.groups[t.group]?.status !== 'Paused').length;
    const next = fanNext({ event, running: running + waiting, heavy, last: lastFan(file) });
    if (next === 'none') return next;
    const r = spawnSync(hook, [next], { stdio: 'ignore', timeout: 30000 }), ok = r.status === 0;
    writeFileSync(file, JSON.stringify({ ts: new Date().toISOString(), who: 'projob', event: ok ? `fan_${next}` : 'fan_error', job, reason: ok ? reason : `${hook} ${next}: ${r.error?.code ?? (r.signal ? `signal ${r.signal}` : `exit ${r.status}`)}` }) + '\n', { flag: 'a' });
    return ok ? next : 'error';
  });
}

export function done(taskId, run = pueue, hook = HOOK) {
  const t = daemon(run).tasks[taskId], checkout = t?.path;
  if (t?.label && Object.hasOwn(GROUPS, t.group) && existsSync(jobDir(checkout, t.label))) {
    const o = outcome(t), d = jobDir(checkout, t.label);
    rmSync(join(d, o.file === 'DONE' ? 'FAILED' : 'DONE'), { force: true });
    writeFileSync(join(d, o.file), `${o.text} · ${tookOf(t.status.Done)}\n`);
  }
  if (FANNED.includes(t?.group)) fanLater('end', t.label ?? `#${taskId}`, false, hook);
}

export const drift = st => Object.entries(GROUPS).filter(([g, { parallel }]) => st.groups[g]?.parallel_tasks !== parallel)
  .map(([g, { parallel }]) => `WARNING: pueue ${st.groups[g] ? `runs ${g} ${st.groups[g].parallel_tasks} at a time` : `has no group ${g}`}, GROUPS in projob.mjs says ${parallel}: run node tools/run/projob.mjs setup\n`).join('');

// the board's tasks (projob's groups only, by task id): running (and paused), queued, other states by state, the last 10 finished
export function sorted(st) {
  const ts = Object.values(st.tasks).filter(t => Object.hasOwn(GROUPS, t.group)).sort((a, b) => a.id - b.id);
  const running = ts.filter(t => ['Running', 'Paused'].includes(stateOf(t))), queued = ts.filter(t => stateOf(t) === 'Queued');
  const other = {};
  for (const t of ts) if (!['Running', 'Paused', 'Queued', 'Done'].includes(stateOf(t))) (other[stateOf(t)] ||= []).push(t);
  const finished = ts.filter(t => stateOf(t) === 'Done').sort((a, b) => Date.parse(b.status.Done.end) - Date.parse(a.status.Done.end)).slice(0, 10);
  return { running, queued, other, finished };
}

export function board(st, infoByLabel, now = Date.now()) {
  const { running, queued, other, finished } = sorted(st), j = t => infoByLabel[t.label] || {};
  const name = t => t.label ?? `#${t.id}`, ago = iso => iso ? fmt((now - Date.parse(iso)) / 1000) : '-';
  return [
    `groups  ${Object.keys(GROUPS).map(g => `${g} ${running.filter(t => t.group === g).length}/${st.groups[g]?.parallel_tasks ?? '?'}${st.groups[g]?.status === 'Paused' ? ' paused' : ''}`).join(' · ')}`,
    '', `RUNNING ${running.length}`, ...running.map(t => `  ${name(t)}  ${t.group}  ${j(t).slot ?? '-'}  ${ago(Object.values(t.status)[0]?.start)}${stateOf(t) === 'Paused' ? '  PAUSED' : ''}  log ${j(t).logAge ?? '-'} ago  ${j(t).last ?? ''}`),
    '', `QUEUED ${queued.length}`, ...queued.map(t => `  ${queued.filter(q => q.group === t.group).indexOf(t) + 1}. ${name(t)}  ${t.group}`),
    ...Object.entries(other).flatMap(([s, list]) => ['', `${s.toUpperCase()} ${list.length}`, ...list.map(t => `  ${name(t)}  ${t.group}`)]),
    '', 'FINISHED (last 10)', ...finished.map(t => { const o = outcome(t); return `  ${name(t)}  ${t.group}  ${o.file} ${o.text}  ${ago(t.status.Done.end)} ago`; }),
  ].join('\n');
}

// a job's folder as the board reads it: job.json (what was asked, the slot), the last line of run.log and its age; {} when there is no folder
export const jobInfo = (repo, id, log = join(jobDir(repo, id), 'run.log')) => { try { const job = load(repo, id); return { job, slot: job.slot, last: tail(log, 1).slice(0, 100), logAge: existsSync(log) ? fmt((Date.now() - statSync(log).mtimeMs) / 1000) : null }; } catch { return {}; } };

function setup(repo) {
  const have = JSON.parse(pueue('group', '--json'));
  for (const [g, { parallel }] of Object.entries(GROUPS)) { have[g] ? pueue('parallel', String(parallel), '-g', g) : pueue('group', 'add', g, '-p', String(parallel)); pueue('start', '-g', g); }
  mkdirSync(join(repo, 'films'), { recursive: true });
  for (const name of SLOTS) if (!existsSync(join(proWorktrees(), name))) must(call('git', ['worktree', 'add', '-q', '--detach', join(proWorktrees(), name), 'HEAD'], { cwd: repo, timeout: 120000 }));
  console.log(`${unhooked()}projob: groups ${Object.entries(GROUPS).map(([g, v]) => `${g} ${v.parallel}`).join(', ')}; slots ${SLOTS.join(' ')} in ${proWorktrees()}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [sub, ...rest] = process.argv.slice(2), repo = proCheckout();
  const run = {
    add() {
      const real = p => { try { return realpathSync(p); } catch { return p; } };
      if (real(dirname(SELF)) !== real(join(repo, 'tools/run'))) throw new Error(`run ${join(repo, 'tools/run/projob.mjs')} add, not ${SELF}: the task runs the projob.mjs that filed it, and only the checkout's copy stays put`);
      const job = parse(rest);
      console.log(`${job.id} queued in ${job.kind}: ${add(repo, job)}`);
    },
    exec: () => exec(repo, rest[0]), done: () => done(rest[0]),
    fan: () => fan(repo, rest[0], { job: rest[1], heavy: rest[2] === 'heavy', reason: `${rest[1]} ${rest[0] === 'start' ? `started${rest[2] === 'heavy' ? ' --heavy' : ''}` : 'ended'}` }), setup: () => setup(repo),
    status() {
      const st = daemon(), live = Object.values(st.tasks).filter(t => t.label && ['Running', 'Paused'].includes(stateOf(t)));
      console.log(unhooked() + drift(st) + board(st, Object.fromEntries(live.map(t => [t.label, jobInfo(repo, t.label)]))));
    },
  }[sub];
  if (!run) { console.error('usage: node tools/run/projob.mjs add|status|setup (see the top of the file)'); process.exitCode = 2; }
  else Promise.resolve().then(run).catch(e => { console.error(`projob: ${e.message}`); process.exitCode = 1; });
}
