#!/usr/bin/env node
// Mac Pro job router (docs: .claude/orchestrate/engine-dashboard/docs/pro-jobs.md).
//   node tools/run/route.mjs --id X --kind gpu --sha S --film F [--timeout M] -- <cmd...>
//   node tools/run/route.mjs status
// Locks are kernel flock(2) locks taken by a perl holder that then execs the job, so a lock lives exactly as long as
// the job's process and is freed by the kernel when it dies. job.json is the only state and only this file writes it.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { homedir, userInfo } from 'node:os';
import { join } from 'node:path';

const KINDS = { exclusive: 45, gpu: 30, cpu: 60, light: 5 };
const ID = /^[a-z0-9-]{1,40}$/;
const FILM = /^[a-z0-9_-]{1,60}$/;
const env = process.env;
const ROOT = env.PRO_ROOT || join(homedir(), 'studio-reel-pro');
const SLOTS = env.PRO_SLOTS || join(homedir(), 'studio-reel-pro-slots');
const JOBS = join(ROOT, 'films', '_jobs');
const LOCKS = join(JOBS, 'locks');
const BOARD = join(JOBS, 'board.jsonl');
const HEARTBEAT_MS = Number(env.PRO_HEARTBEAT_MS || 60_000);
const STALL_HB_MS = Number(env.PRO_STALL_HB_MS || 180_000);
const STALL_LOG_MS = Number(env.PRO_STALL_LOG_MS || 600_000);

const HOLD = String.raw`
use Fcntl qw(:flock F_GETFD F_SETFD FD_CLOEXEC);
my ($dir, $kind, $n, $slots, $sha, @cmd) = @ARGV;
my @keep;
sub grab { my ($mode, @names) = @_;
  while (1) { for my $nm (@names) {
    open(my $fh, '>>', "$dir/$nm.lock") or die "lock $nm: $!\n";
    if (flock($fh, $mode | LOCK_NB)) { fcntl($fh, F_SETFD, fcntl($fh, F_GETFD, 0) & ~FD_CLOEXEC); push @keep, $fh; return $nm }
    close $fh } select(undef, undef, undef, 0.2) } }
grab($kind eq 'exclusive' ? LOCK_EX : LOCK_SH, 'machine') unless $kind eq 'light';
grab(LOCK_EX, map { "$kind-$_" } 0 .. $n - 1) if $kind eq 'gpu' || $kind eq 'cpu';
opendir(my $d, $slots) or die "no slots dir $slots\n";
my @s = sort grep { /^s\d+$/ && -d "$slots/$_" } readdir $d;
die "no slots in $slots\n" unless @s;
my $slot = grab(LOCK_EX, map { "slot-$_" } @s); $slot =~ s/^slot-//;
chdir "$slots/$slot" or die "chdir $slot: $!\n";
system('git', 'checkout', '--detach', '-q', $sha) == 0 or die "checkout $sha failed in $slot\n";
open(my $o, '>&=', 3) or die "fd 3: $!\n"; print $o "got $slot\n"; close $o;
exec { $cmd[0] } @cmd or die "exec $cmd[0]: $!\n";
`;

const now = () => new Date().toISOString();
const die = m => { console.error(`route: ${m}`); process.exit(2); };

function limits() {
  const f = join(JOBS, 'config.json');
  const c = existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : {};
  return { gpu: Number(env.GPU_N || c.GPU_N || 1), cpu: Number(env.CPU_N || c.CPU_N || 3) };
}

function save(dir, job) {
  const tmp = join(dir, `.job.json.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(job, null, 2) + '\n');
  renameSync(tmp, join(dir, 'job.json'));
}

const board = (job, event) =>
  appendFileSync(BOARD, JSON.stringify({ t: now(), id: job.id, event, state: job.state, kind: job.kind, slot: job.slot }) + '\n');

function notify(subject) {
  if (!env.PRO_NOTIFY) return;
  const [bin, ...args] = env.PRO_NOTIFY.trim().split(/\s+/).map(a => a === '{subject}' ? subject : a);
  spawn(bin, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
}

const subject = (job, what) => `[job] ${job.id} · ${job.kind} · ${job.slot ?? '-'} · ${what}`;
const tail = (f, n) => existsSync(f) ? readFileSync(f, 'utf8').trimEnd().split('\n').slice(-n) : [];

function allJobs() {
  const films = join(ROOT, 'films');
  if (!existsSync(films)) return [];
  return readdirSync(films).filter(f => f !== '_jobs' && existsSync(join(films, f, 'jobs')))
    .flatMap(f => readdirSync(join(films, f, 'jobs')).map(id => join(films, f, 'jobs', id)))
    .filter(d => existsSync(join(d, 'job.json')))
    .map(dir => ({ dir, job: JSON.parse(readFileSync(join(dir, 'job.json'), 'utf8')) }));
}

function alive(pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; }
}

function parse(argv) {
  const sep = argv.indexOf('--');
  if (sep < 0 || sep === argv.length - 1) die('missing -- <cmd>');
  const o = {};
  for (let i = 0; i < sep; i += 2) o[argv[i].replace(/^--/, '')] = argv[i + 1];
  if (!ID.test(o.id ?? '')) die(`bad id "${o.id}": [a-z0-9-], at most 40 chars`);
  if (!(o.kind in KINDS)) die(`bad kind "${o.kind}": ${Object.keys(KINDS).join('|')}`);
  if (!/^[0-9a-f]{7,40}$/.test(o.sha ?? '')) die(`bad sha "${o.sha}"`);
  if (!FILM.test(o.film ?? '')) die(`bad film "${o.film}"`);
  const timeout = Number(o.timeout ?? KINDS[o.kind]);
  if (!(timeout > 0)) die(`bad timeout "${o.timeout}"`);
  return { ...o, timeout, cmd: argv.slice(sep + 1) };
}

function run(argv) {
  const o = parse(argv);
  if (allJobs().some(j => j.job.id === o.id)) die(`id ${o.id} was used already`);
  const dir = join(ROOT, 'films', o.film, 'jobs', o.id);
  const out = join(dir, 'out');
  mkdirSync(out, { recursive: true });
  mkdirSync(LOCKS, { recursive: true });
  const logFile = join(dir, 'run.log');
  const job = { id: o.id, kind: o.kind, sha: o.sha, by: env.PRO_BY || userInfo().username, cmd: o.cmd, slot: null,
    state: 'queued', pid: null, started: null, heartbeat: null, ended: null, exit: null, out };
  const log = openSync(logFile, 'a');
  const lim = limits();
  const child = spawn('perl', ['-e', HOLD, LOCKS, o.kind, String(lim[o.kind] ?? 0), SLOTS, o.sha, ...o.cmd],
    { stdio: ['ignore', log, log, 'pipe'], env: { ...env, JOB_OUT: out }, detached: true });
  job.pid = child.pid;
  save(dir, job); board(job, 'queued');

  let timers = [];
  let lastSize = 0, lastGrow = Date.now();
  child.stdio[3].on('data', b => {
    const m = /got (\S+)/.exec(String(b));
    if (!m || job.state !== 'queued') return;
    Object.assign(job, { slot: m[1], state: 'running', started: now(), heartbeat: now() });
    save(dir, job); board(job, 'start'); notify(subject(job, 'BẮT ĐẦU'));
    timers.push(setInterval(() => {
      job.heartbeat = now();
      const size = statSync(logFile).size;
      if (size !== lastSize) { lastSize = size; lastGrow = Date.now(); if (job.state === 'stalled') job.state = 'running'; }
      else if (job.state === 'running' && Date.now() - lastGrow > STALL_LOG_MS) {
        job.state = 'stalled';
        notify(subject(job, `KẸT ${Math.round((Date.now() - lastGrow) / 60_000)}m`));
      }
      save(dir, job); board(job, job.state === 'stalled' ? 'stalled' : 'heartbeat');
    }, HEARTBEAT_MS));
    timers.push(setTimeout(() => {
      appendFileSync(logFile, `route: timeout after ${o.timeout} min\n`);
      try { process.kill(-child.pid, 'SIGTERM'); } catch {}
      setTimeout(() => { try { process.kill(-child.pid, 'SIGKILL'); } catch {} }, 10_000).unref();
    }, o.timeout * 60_000));
  });
  child.on('exit', (code, sig) => {
    timers.forEach(t => clearInterval(t));
    const exit = code ?? 128 + ({ SIGTERM: 15, SIGKILL: 9 }[sig] ?? 1);
    Object.assign(job, { state: exit === 0 ? 'done' : 'failed', ended: now(), exit });
    save(dir, job); board(job, job.state);
    writeFileSync(join(dir, exit === 0 ? 'DONE' : 'FAILED'), `${exit}\n`);
    const dur = job.started ? `${Math.round((Date.parse(job.ended) - Date.parse(job.started)) / 1000)}s` : '0s';
    notify(subject(job, exit === 0 ? `XONG ${dur} · ${out}` : `LỖI exit ${exit} · ${tail(logFile, 10).join(' | ')}`));
    process.exit(exit);
  });
}

const age = t => t ? `${Math.round((Date.now() - Date.parse(t)) / 60_000)}m` : '-';

function status() {
  const jobs = allJobs();
  for (const { dir, job } of jobs) {
    const stale = job.state === 'running' && Date.now() - Date.parse(job.heartbeat) > STALL_HB_MS;
    const lost = ['running', 'queued'].includes(job.state) && !alive(job.pid);
    if (stale || lost) {
      job.state = 'stalled'; save(dir, job); board(job, 'stalled');
      notify(subject(job, `KẸT ${age(job.heartbeat)}`));
    }
  }
  const live = jobs.filter(j => ['running', 'stalled'].includes(j.job.state) && j.job.slot);
  const queue = jobs.filter(j => j.job.state === 'queued');
  const done = jobs.filter(j => ['done', 'failed'].includes(j.job.state))
    .sort((a, b) => Date.parse(b.job.ended) - Date.parse(a.job.ended)).slice(0, 10);
  const slots = existsSync(SLOTS) ? readdirSync(SLOTS).filter(s => /^s\d+$/.test(s)).sort() : [];
  const used = new Set(live.map(j => j.job.slot));
  const lines = ['RUNNING', 'id\tkind\tslot\tstate\tage\tlast log'];
  for (const { dir, job } of live) lines.push([job.id, job.kind, job.slot, job.state, age(job.started), tail(join(dir, 'run.log'), 1)[0] ?? ''].join('\t'));
  lines.push('', 'QUEUE', 'pos\tid\tkind\twaits on');
  queue.forEach(({ job }, i) => lines.push([i + 1, job.id, job.kind, job.kind === 'light' ? 'slot' : `${job.kind} lock`].join('\t')));
  lines.push('', 'LAST 10', 'id\tkind\tstate\texit\tended');
  for (const { job } of done) lines.push([job.id, job.kind, job.state, job.exit, job.ended].join('\t'));
  lines.push('', `FREE SLOTS ${slots.filter(s => !used.has(s)).join(' ') || '-'}`);
  console.log(lines.join('\n'));
}

const argv = process.argv.slice(2);
if (argv[0] === 'status') status();
else if (spawnSync('perl', ['-v']).status !== 0) die('perl not found');
else run(argv);
