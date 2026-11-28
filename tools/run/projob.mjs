// Mac Pro jobs on pueue (docs/pro-queue.md):
//   node tools/run/projob.mjs add --id <id> --kind gpu|cpu|light|exclusive --sha <sha> --film <film> [--timeout <min>] [--by <who>] -- <cmd> [args, {out} = the job's out folder]
//   node tools/run/projob.mjs status | setup
//   exec <id> (a task), done <task id> (the daemon's callback), settle (a ctl task): pueued runs these
import { spawn, spawnSync } from 'node:child_process';
import { closeSync, existsSync, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readSync, readlinkSync, realpathSync, renameSync, rmSync, statSync, symlinkSync, unlinkSync, writeFileSync, writeSync } from 'node:fs';
import { constants, homedir, userInfo } from 'node:os';
import { join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { proCheckout, proWorktrees } from './preflight.mjs';

export const GROUPS = { gpu: { parallel: 2, timeout: 30 }, cpu: { parallel: 3, timeout: 60 }, light: { parallel: 2, timeout: 5 }, exclusive: { parallel: 1, timeout: 45 } };
const OTHERS = ['gpu', 'cpu', 'light'], KEEP = ['films', 'node_modules', '.pixi'], SELF = fileURLToPath(import.meta.url), GRACE_MS = 15000;
// an exclusive job runs only while gpu, cpu and light are idle, so it borrows a gpu slot instead of keeping its own
export const slotOf = (group, worker) => group === 'exclusive' ? 'gpu-1' : `${group}-${worker}`;
export const SLOTS = OTHERS.flatMap(g => Array.from({ length: GROUPS[g].parallel }, (_, w) => slotOf(g, w)));
const oldSlots = () => process.env.PRO_OLD_SLOTS || join(homedir(), 'studio-reel-pro-slots');
export const cleanEnv = (env = process.env) => Object.fromEntries(Object.entries(env).filter(([k]) => !k.startsWith('GIT_')));
const index = repo => join(repo, 'films/_jobs'), jobDir = (repo, id) => join(index(repo), id);
const load = (repo, id) => JSON.parse(readFileSync(join(jobDir(repo, id), 'job.json'), 'utf8'));
const save = (dir, job) => { writeFileSync(join(dir, 'job.json.tmp'), JSON.stringify(job, null, 2) + '\n'); renameSync(join(dir, 'job.json.tmp'), join(dir, 'job.json')); };
const fmt = s => s >= 3600 ? `${Math.floor(s / 3600)}h${Math.floor(s % 3600 / 60)}m` : s >= 60 ? `${Math.floor(s / 60)}m${Math.floor(s % 60)}s` : `${Math.floor(s)}s`;
export function pueueRun(a, timeout = 30000) {
  const r = spawnSync('pueue', a, { encoding: 'utf8', timeout });
  if (r.error?.code === 'ETIMEDOUT') throw new Error(`pueue ${a.join(' ')}: timed out after ${timeout / 1000} s, is pueued up? (brew services start pueue)`);
  if (r.status !== 0) throw new Error(`pueue ${a.join(' ')}: ${(r.stderr || r.error?.message || '').trim()}`);
  return r.stdout;
}
const pueue = (...a) => pueueRun(a);
const daemon = (run = pueue) => JSON.parse(run('status', '--json'));
const settleLater = (run = pueue) => run('add', '-g', 'ctl', '-e', '--', process.execPath, SELF, 'settle');
const config = () => process.env.PUEUE_CONFIG_PATH || join(homedir(), 'Library/Application Support/pueue/pueue.yml');
const unhooked = () => existsSync(config()) && /projob\.mjs\S* done/.test(readFileSync(config(), 'utf8')) ? '' : `WARNING: ${config()} has no projob callback, so no job ends with DONE or FAILED and no exclusive job starts (docs/pro-queue.md)\n`;
export const stateOf = t => typeof t.status === 'string' ? t.status : Object.keys(t.status)[0];
export const withOut = (args, out) => args.map(a => a.replaceAll('{out}', out));

export function parse(argv) {
  const at = argv.indexOf('--'), cmd = at < 0 ? [] : argv.slice(at + 1);
  const { values: v } = parseArgs({ args: at < 0 ? argv : argv.slice(0, at), strict: true,
    options: Object.fromEntries(['id', 'kind', 'sha', 'film', 'timeout', 'by'].map(k => [k, { type: 'string' }])) });
  const timeout = v.timeout === undefined ? GROUPS[v.kind]?.timeout : Number(v.timeout);
  const bad = [
    !/^[a-z0-9][a-z0-9-]{0,39}$/.test(v.id ?? '') && '--id: [a-z0-9-], at most 40 characters, e.g. c3-hairswap-1405',
    !Object.hasOwn(GROUPS, v.kind ?? '') && `--kind: one of ${Object.keys(GROUPS).join(', ')}`,
    !/^[0-9a-f]{40}$/.test(v.sha ?? '') && '--sha: the full commit (git rev-parse HEAD), pushed to origin',
    !/^(_pr\d+|_kit|[a-z0-9][a-z0-9-]*)$/.test(v.film ?? '') && '--film: a film folder name, _pr<n> or _kit',
    !(timeout > 0 && timeout <= 600) && '--timeout: minutes, over 0 and at most 600',
    !cmd.length && 'give the command after --',
  ].filter(Boolean);
  if (bad.length) throw new Error(bad.join('\n'));
  return { id: v.id, kind: v.kind, sha: v.sha, film: v.film, timeout, by: v.by || userInfo().username, cmd };
}

export function claim(repo, job) {
  const dir = join(repo, 'films', job.film, 'jobs', job.id);
  mkdirSync(index(repo), { recursive: true });
  try { symlinkSync(relative(index(repo), dir), jobDir(repo, job.id)); } catch (e) { throw e.code === 'EEXIST' ? new Error(`id ${job.id} is taken: ids are never reused`) : e; }
  mkdirSync(join(dir, 'out'), { recursive: true });
  save(dir, { ...job, out: join(dir, 'out'), added: new Date().toISOString() });
  return dir;
}

export function resetSlot(slot, sha, env = cleanEnv(), ms = { git: 60000, fetch: 300000 }) {
  const quiet = { ...env, GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes' };
  const run = (a, timeout) => {
    const r = spawnSync('git', a, { cwd: slot, env: quiet, encoding: 'utf8', timeout });
    if (r.error?.code === 'ETIMEDOUT') throw new Error(`git ${a.join(' ')}: timed out after ${timeout / 1000} s`);
    return r;
  };
  const git = (...a) => { const r = run(a, a[0] === 'fetch' ? ms.fetch : ms.git); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${(r.stderr || r.error?.message || '').trim()}`); return r.stdout.trim(); };
  rmSync(join(git('rev-parse', '--absolute-git-dir'), 'index.lock'), { force: true });
  if (run(['cat-file', '-e', `${sha}^{commit}`], ms.git).status !== 0) git('fetch', '-q', 'origin', sha);
  git('reset', '-q', '--hard');
  git('clean', '-fdxq', ...KEEP.flatMap(k => ['-e', `/${k}`]));
  git('checkout', '-q', '--detach', sha);
}

export function exclusivePlan(st) {
  const ts = Object.values(st.tasks), busy = g => ts.some(t => t.group === g && ['Running', 'Paused'].includes(stateOf(t)));
  const waiting = ts.filter(t => t.group === 'exclusive' && stateOf(t) === 'Queued').sort((a, b) => a.id - b.id);
  const paused = g => st.groups[g]?.status === 'Paused', cmds = [];
  if (!paused('exclusive')) cmds.push(['pause', '-w', '-g', 'exclusive']);
  if (busy('exclusive') || waiting.length) {
    for (const g of OTHERS) if (!paused(g)) cmds.push(['pause', '-w', '-g', g]);
    if (!cmds.length && !busy('exclusive') && !OTHERS.some(busy)) cmds.push(['start', String(waiting[0].id)]);
  } else for (const g of OTHERS) if (paused(g)) cmds.push(['start', '-g', g]);
  return cmds;
}

// a settle that fails queues the next one, so the exclusive pauses never stay for good
export function settle(run = pueue, wait = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)) {
  try {
    run('clean', '-g', 'ctl');
    for (const pass of [1, 2]) { const cmds = exclusivePlan(daemon(run)); for (const c of cmds) run(...c); if (pass === 1 && !cmds.some(c => c[0] === 'pause')) return; }
  } catch (e) { wait(2000); settleLater(run); throw e; }
}

export function outcome(t) {
  const r = t.status.Done.result;
  if (r === 'Success') return { file: 'DONE', text: 'exit 0' };
  const [k, v] = typeof r === 'string' ? [r] : Object.entries(r)[0];
  return { file: 'FAILED', text: k === 'Failed' ? `exit ${v}` : [k, v].filter(x => x !== undefined).join(' ') };
}

function notify(repo, text, log = console.error) {
  const f = join(index(repo), 'notify.json');
  if (!existsSync(f)) return;
  try {
    const argv = JSON.parse(readFileSync(f, 'utf8'));
    if (!Array.isArray(argv) || !argv.length || !argv.every(a => typeof a === 'string')) throw new Error('not an argv array of strings');
    spawnSync(argv[0], argv.slice(1).map(a => a.replaceAll('{text}', text)), { timeout: 20000, stdio: 'ignore' });
  } catch (e) { log(`${f} ignored: ${e.message}`); }
}
export function tail(f, n, bytes = 16384) {
  if (!existsSync(f)) return '';
  const fd = openSync(f, 'r');
  try {
    const size = fstatSync(fd).size, buf = Buffer.alloc(Math.min(size, bytes));
    readSync(fd, buf, 0, buf.length, size - buf.length);
    return buf.toString('utf8').trimEnd().split('\n').slice(-n).join('\n');
  } finally { closeSync(fd); }
}

// the slot's films, node_modules and .pixi are links to the checkout's; anything else in their place goes (a slot holds nothing to keep)
export function linkSlot(repo, slot) {
  for (const k of KEEP) {
    const at = join(slot, k), to = join(repo, k);
    let st = null;
    try { st = lstatSync(at); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    if (st?.isSymbolicLink() && readlinkSync(at) === to) continue;
    if (st) rmSync(at, { recursive: true, force: true });
    if (existsSync(to)) symlinkSync(to, at);
  }
}

// pueued gives each task a process group of its own: this lists it, less this runner, the shell that runs it and ps
function group() {
  const r = spawnSync('ps', ['-A', '-o', 'pid=,pgid=,stat='], { encoding: 'utf8', timeout: 10000 });
  const rows = (r.stdout || '').trim().split('\n').map(l => l.trim().split(/\s+/)), pg = rows.find(([p]) => Number(p) === process.pid)?.[1];
  return rows.filter(([p, g, s]) => g === pg && !s.startsWith('Z') && ![process.pid, process.ppid, r.pid].includes(Number(p))).map(([p]) => Number(p));
}
const signal = (pids, sig) => { for (const p of pids) try { process.kill(p, sig); } catch (e) { if (e.code !== 'ESRCH') throw e; } };

function exec(repo, id) {
  const dir = jobDir(repo, id), job = load(repo, id), slotName = slotOf(process.env.PUEUE_GROUP, process.env.PUEUE_WORKER_ID), slot = join(proWorktrees(), slotName);
  const logFile = join(dir, 'run.log'), log = openSync(logFile, 'a'), say = s => writeSync(log, `[projob ${new Date().toISOString()}] ${s}\n`);
  say(`${id} · ${job.kind} · ${slotName} · ${job.sha} · ${JSON.stringify(job.cmd)}`);
  try { resetSlot(slot, job.sha); linkSlot(repo, slot); } catch (e) { say(existsSync(slot) ? `slot ${slotName} reset failed, the job did not start: ${e.message}` : `slot ${slot} is missing (node tools/run/projob.mjs setup makes it)`); process.exit(1); }
  save(dir, { ...job, slot: slotName });
  notify(repo, `[job] ${id} · ${job.kind} · ${slotName} · BẮT ĐẦU`, say);
  // the runner exits only once the job's process group is empty: SIGTERM, then SIGKILL to what is left after 15 s
  let deadline = 0;
  const term = () => { deadline ||= Date.now() + GRACE_MS; signal(group(), 'SIGTERM'); };
  const kill = () => { const left = group(); if (left.length) { say(`SIGKILL to ${left.length} processes`); signal(left, 'SIGKILL'); } };
  const stop = why => {
    if (deadline) return;
    say(`${why}: SIGTERM to the job's process group, SIGKILL in 15 s`);
    term();
    setTimeout(kill, GRACE_MS);
  };
  const finish = (code, what) => {
    say(what);
    const left = group();
    if (left.length) { say(`${left.length} processes left in the job's process group: SIGTERM, SIGKILL in 15 s`); term(); }
    setInterval(() => {
      if (Date.now() < deadline && group().length) return;
      kill();
      process.exit(code);
    }, 200);
  };
  process.on('SIGTERM', () => stop('SIGTERM'));
  setTimeout(() => stop(`timeout after ${job.timeout} min`), job.timeout * 60000).unref();
  let quiet = false;
  setInterval(() => { const min = (Date.now() - statSync(logFile).mtimeMs) / 60000; if (min >= 10 && !quiet) notify(repo, `[job] ${id} · ${job.kind} · ${slotName} · KẸT ${Math.floor(min)}m`, say); quiet = min >= 10; }, 60000).unref();
  const child = spawn(job.cmd[0], withOut(job.cmd.slice(1), job.out), { cwd: slot, env: { ...cleanEnv(), JOB_ID: id, JOB_OUT: job.out }, stdio: ['ignore', log, log] });
  child.on('error', e => finish(127, `could not start: ${e.message}`));
  child.on('close', (code, sig) => finish(code ?? 128 + constants.signals[sig], `exit ${code ?? sig}`));
}

export const tookOf = d => d.start && d.end ? fmt((Date.parse(d.end) - Date.parse(d.start)) / 1000) : '-';

// a ctl task ends without a settle: settle queues its own retry
export function done(repo, taskId, run = pueue) {
  let t;
  try {
    t = daemon(run).tasks[taskId];
    if (!t?.label || t.group === 'ctl' || !existsSync(jobDir(repo, t.label))) return;
    const dir = jobDir(repo, t.label), job = load(repo, t.label), o = outcome(t), d = t.status.Done;
    const took = tookOf(d), head = `[job] ${job.id} · ${job.kind} · ${job.slot ?? '-'}`;
    writeFileSync(join(dir, o.file), `${o.text} · ${took}\n`);
    notify(repo, o.file === 'DONE' ? `${head} · XONG ${took} · ${job.out}` : `${head} · LỖI ${o.text}\n${tail(join(dir, 'run.log'), 10)}`);
  } finally { if (t?.group !== 'ctl') settleLater(run); }
}

export function board(st, infoByLabel, now = Date.now()) {
  const ts = Object.values(st.tasks).filter(t => Object.hasOwn(GROUPS, t.group)).sort((a, b) => a.id - b.id), j = t => infoByLabel[t.label] || {};
  const since = t => Object.values(t.status)[0]?.start, ago = iso => iso ? fmt((now - Date.parse(iso)) / 1000) : '-';
  const running = ts.filter(t => ['Running', 'Paused'].includes(stateOf(t))), queued = ts.filter(t => stateOf(t) === 'Queued');
  const waitsOn = t => t.group === 'exclusive' ? `the others to finish (${running.filter(r => r.group !== 'exclusive').length} running)`
    : st.groups[t.group]?.status !== 'Paused' ? `a free ${t.group} slot` : ts.some(e => e.group === 'exclusive' && stateOf(e) !== 'Done') ? 'the exclusive job' : `${t.group} is paused`;
  const out = [`groups  ${Object.keys(GROUPS).map(g => `${g} ${running.filter(t => t.group === g).length}/${st.groups[g]?.parallel_tasks ?? '?'}${st.groups[g]?.status === 'Paused' ? ' paused' : ''}`).join(' · ')}`];
  if (running.some(t => t.group === 'exclusive') && running.some(t => t.group !== 'exclusive')) out.push('CONFLICT: an exclusive job runs beside other jobs');
  out.push('', `RUNNING ${running.length}`, ...running.map(t => `  ${t.label ?? `#${t.id}`}  ${t.group}  ${j(t).slot ?? '-'}  ${ago(since(t))}${stateOf(t) === 'Paused' ? '  PAUSED' : ''}  log ${j(t).logAge ?? '-'} ago  ${j(t).last ?? ''}`));
  out.push('', `QUEUED ${queued.length}`, ...queued.map(t => `  ${queued.filter(q => q.group === t.group).indexOf(t) + 1}. ${t.label ?? `#${t.id}`}  ${t.group}  waits for ${waitsOn(t)}`));
  const finished = ts.filter(t => stateOf(t) === 'Done').sort((a, b) => Date.parse(b.status.Done.end) - Date.parse(a.status.Done.end)).slice(0, 10);
  out.push('', 'FINISHED (last 10)', ...finished.map(t => { const o = outcome(t); return `  ${t.label ?? `#${t.id}`}  ${t.group}  ${o.file} ${o.text}  ${ago(t.status.Done.end)} ago`; }));
  return out.join('\n');
}

// the task goes in first: a failed add leaves no group paused, and gives the id back
export function add(repo, job, run = pueue) {
  const dir = claim(repo, job);
  try { run('add', '-g', job.kind, '-l', job.id, '-w', repo, '-e', '--', process.execPath, SELF, 'exec', job.id); }
  catch (e) { unlinkSync(jobDir(repo, job.id)); rmSync(dir, { recursive: true, force: true }); throw e; }
  if (job.kind === 'exclusive') for (const g of OTHERS) run('pause', '-w', '-g', g);
  settleLater(run);
  return dir;
}

function jobInfo(repo, id) {
  try { const log = join(jobDir(repo, id), 'run.log'); return { slot: load(repo, id).slot, last: tail(log, 1).slice(0, 100), logAge: existsSync(log) ? fmt((Date.now() - statSync(log).mtimeMs) / 1000) : null }; } catch { return {}; }
}

function setup(repo) {
  const have = JSON.parse(pueue('group', '--json'));
  for (const [g, n] of [...Object.entries(GROUPS).map(([g, v]) => [g, v.parallel]), ['ctl', 1]]) have[g] ? pueue('parallel', String(n), '-g', g) : pueue('group', 'add', g, '-p', String(n));
  settle();
  mkdirSync(join(repo, 'films'), { recursive: true });
  const git = (...a) => { const r = spawnSync('git', a, { cwd: repo, env: cleanEnv(), encoding: 'utf8', timeout: 120000 }); if (r.status !== 0) throw new Error(`git ${a.join(' ')}: ${(r.stderr || r.error?.message || '').trim()}`); return r.stdout; };
  for (const name of SLOTS) {
    const slot = join(proWorktrees(), name);
    if (!existsSync(slot)) git('worktree', 'add', '-q', '--detach', slot, 'HEAD');
    linkSlot(repo, slot);
  }
  const old = existsSync(oldSlots()) ? realpathSync(oldSlots()) : oldSlots(), left = [];
  for (const wt of git('worktree', 'list', '--porcelain').split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice(9))) {
    if (!wt.startsWith(old + sep)) continue;
    for (const k of KEEP) try { if (lstatSync(join(wt, k)).isSymbolicLink()) unlinkSync(join(wt, k)); } catch (e) { if (e.code !== 'ENOENT') throw e; }
    try { git('worktree', 'remove', wt); } catch (e) { left.push(`WARNING: old slot ${wt} not removed: ${e.message}`); }
  }
  console.log(`${unhooked()}${left.map(l => l + '\n').join('')}projob: groups ${Object.entries(GROUPS).map(([g, v]) => `${g} ${v.parallel}`).join(', ')}, ctl 1; slots ${SLOTS.join(' ')} in ${proWorktrees()}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const [sub, ...rest] = process.argv.slice(2), repo = proCheckout();
  const run = {
    add() {
      if (SELF.startsWith(proWorktrees() + sep)) throw new Error(`run add from ${repo}: a slot is reset under its job`);
      const job = parse(rest), dir = add(repo, job);
      console.log(`${job.id} queued in ${job.kind}: ${dir}`);
    },
    exec: () => exec(repo, rest[0]), done: () => done(repo, rest[0]), settle: () => settle(), setup: () => setup(repo),
    status() {
      const st = daemon(), live = Object.values(st.tasks).filter(t => t.label && ['Running', 'Paused'].includes(stateOf(t)));
      console.log(unhooked() + board(st, Object.fromEntries(live.map(t => [t.label, jobInfo(repo, t.label)]))));
    },
  }[sub];
  if (!run) { console.error('usage: node tools/run/projob.mjs add|status|setup (see the top of the file)'); process.exitCode = 2; }
  else try { run(); } catch (e) { console.error(`projob: ${e.message}`); process.exitCode = 1; }
}
