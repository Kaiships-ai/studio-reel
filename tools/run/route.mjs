#!/usr/bin/env node
// Mac Pro job router. How to call it, the kinds and the job folder: styles/stick-man/.claude/skills/verify/SKILL.md (Launch).
//   node tools/run/route.mjs --id X --kind gpu --sha S --film F [--timeout M] -- <cmd...>
//     ({out} in any argument becomes the job's out folder, also set as $JOB_OUT)
//   node tools/run/route.mjs status
// One perl holder per job takes the kernel flock(2) locks (kind, then machine through a turnstile, then a slot), resets
// the slot, and runs the job in its own process group with the lock fds close-on-exec. When the job ends, or the holder
// gets INT/TERM/HUP, it kills the whole group and exits, so the locks die with it. Only this file writes job.json.
import { spawn, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { constants, homedir, userInfo } from 'node:os';
import { join } from 'node:path';

const KINDS = { exclusive: 45, gpu: 30, cpu: 60, light: 5 };
const ID = /^[a-z0-9-]{1,40}$/;
const FILM = /^[a-z0-9_-]{1,60}$/;
const env = process.env;
const ROOT = env.PRO_ROOT || join(homedir(), 'studio-reel-pro');
const SLOTS = env.PRO_SLOTS || join(homedir(), 'studio-reel-pro-slots');
const JOBS = join(ROOT, 'films', '_jobs');
const LOCKS = join(JOBS, 'locks');
const IDS = join(JOBS, 'ids');
const BOARD = join(JOBS, 'board.jsonl');
const HEARTBEAT_MS = Number(env.PRO_HEARTBEAT_MS || 60_000);
const STALL_HB_MS = Number(env.PRO_STALL_HB_MS || 180_000);
const STALL_LOG_MS = Number(env.PRO_STALL_LOG_MS || 600_000);

const HOLD = String.raw`
use Fcntl qw(:flock);
use POSIX ();
my ($dir, $kind, $n, $slots, $sha, @cmd) = @ARGV;
my (%held, %seen, $job, $stop);
open(my $rep, '>&=', 3) or die "fd 3: $!\n"; $rep->autoflush(1);
sub tell_route { print $rep "$_[0]\n" }
sub nap { exit 143 if $stop && !$job; select(undef, undef, undef, 0.2) }
sub lockfile { open(my $f, '>>', "$dir/$_[0].lock") or die "lock $_[0]: $!\n"; $f }
sub any_ex { while (1) { for my $nm (@_) { my $f = lockfile($nm);
  if (flock($f, LOCK_EX | LOCK_NB)) { $held{$nm} = $f; return $nm } close $f } nap() } }
# A git child is always waited for, so a stop never leaves it holding index.lock.
sub git_ok { my $r = system('git', @_); exit 143 if $stop; $r == 0 }
# Every descendant of the job, also those in their own group or session (a detached browser); dead pids are dropped.
sub walk { my %kids; for (split /\n/, qx(ps -A -o pid= -o ppid=)) { my ($p, $pp) = split ' '; push @{$kids{$pp}}, $p }
  delete $seen{$_} for grep { !kill 0, $_ } keys %seen;
  my @q = ($job, keys %seen);
  while (defined(my $p = shift @q)) { for my $c (@{$kids{$p} || []}) { push @q, $c unless $seen{$c}++ } } }
sub kill_all { kill $_[0], -$job; walk(); kill $_[0], keys %seen if %seen }
sub halt { $stop ||= time; kill_all('TERM') if $job }
$SIG{$_} = \&halt for qw(INT TERM HUP);
if ($kind ne 'light') { tell_route('waits kind'); any_ex(map { "$kind-$_" } 0 .. $n - 1) }
tell_route('waits machine');
my ($m, $t) = (lockfile('machine'), lockfile('turnstile'));
if ($kind eq 'exclusive') { nap() until flock($t, LOCK_EX | LOCK_NB); nap() until flock($m, LOCK_EX | LOCK_NB) }
else { until (flock($t, LOCK_EX | LOCK_NB) && flock($t, LOCK_UN) && flock($m, LOCK_SH | LOCK_NB)) { nap() } }
close $t;
tell_route('waits slot');
opendir(my $d, $slots) or die "no slots dir $slots\n";
my @s = sort grep { /^s\d+$/ && -d "$slots/$_" } readdir $d;
die "no slots in $slots\n" unless @s;
my $slot = any_ex(map { "slot-$_" } @s); $slot =~ s/^slot-//;
chdir "$slots/$slot" or die "chdir $slot: $!\n";
# The slot lock is held, so any index.lock is left from a git that died.
chomp(my $gd = qx(git rev-parse --git-dir)); unlink "$gd/index.lock" if $gd;
git_ok('reset', '--hard', '-q') or die "reset failed in $slot\n";
git_ok('clean', '-fdq', '-e', 'films', '-e', 'node_modules', '-e', '.pixi') or die "clean failed in $slot\n";
my @dirty = grep { !m{^\?\? (films|node_modules|\.pixi)/?$} } split /\n/, qx(git status --porcelain);
exit 143 if $stop;
die "slot $slot still dirty after reset: @dirty\n" if @dirty;
git_ok('checkout', '--detach', '-q', $sha) or die "checkout $sha failed in $slot\n";
exit 143 if $stop;
tell_route("got $slot");
$job = fork() // die "fork: $!\n";
if (!$job) { POSIX::setpgid(0, 0); POSIX::close(3); exec { $cmd[0] } @cmd or die "exec $cmd[0]: $!\n" }
POSIX::setpgid($job, $job);
kill_all('TERM') if $stop;
close $rep;
my ($st, $tick) = (undef, 0);
while (1) { if (waitpid($job, POSIX::WNOHANG()) == $job) { $st = $?; last }
  walk() if $tick++ % 5 == 0;
  kill_all('KILL') if $stop && time - $stop >= 10; nap() }
kill_all('KILL');
my $code = $st & 127 ? 128 + ($st & 127) : $st >> 8;
exit($stop && !$code ? 143 : $code);
`;
const now = () => new Date().toISOString();
const die = m => { console.error(`route: ${m}`); process.exit(2); };

function limits() {
  const f = join(JOBS, 'config.json');
  let c = {};
  try { if (existsSync(f)) c = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { die(`bad ${f}: ${e.message}`); }
  if (typeof c !== 'object' || c === null || Array.isArray(c)) die(`bad ${f}: not a JSON object`);
  const n = (name, dflt) => {
    const v = env[name] ?? c[name] ?? dflt;
    if (!/^[1-9]\d*$/.test(String(v))) die(`bad ${name} "${v}": an integer of at least 1`);
    return Number(v);
  };
  return { gpu: n('GPU_N', 2), cpu: n('CPU_N', 3), exclusive: 1, light: 0 };
}

function save(dir, job) {
  const tmp = join(dir, `.job.json.${process.pid}.tmp`);
  writeFileSync(tmp, JSON.stringify(job, null, 2) + '\n');
  renameSync(tmp, join(dir, 'job.json'));
}

const board = (job, event) =>
  appendFileSync(BOARD, JSON.stringify({ t: now(), id: job.id, event, state: job.state, kind: job.kind, slot: job.slot }) + '\n');

function notifier() {
  if (!env.PRO_NOTIFY) return () => {};
  let argv;
  try { argv = JSON.parse(env.PRO_NOTIFY); } catch { argv = null; }
  if (!Array.isArray(argv) || !argv.length || !argv.every(a => typeof a === 'string')) die('PRO_NOTIFY must be a JSON array of strings');
  return subject => {
    const [bin, ...args] = argv.map(a => a.replaceAll('{subject}', subject));
    spawn(bin, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
  };
}

const subject = (job, what) => `[job] ${job.id} · ${job.kind} · ${job.slot ?? '-'} · ${what}`;
const tail = (f, n) => existsSync(f) ? readFileSync(f, 'utf8').trimEnd().split('\n').slice(-n) : [];

function allJobs() {
  const films = join(ROOT, 'films');
  if (!existsSync(films)) return { jobs: [], bad: [] };
  const jobs = [], bad = [];
  const dirs = readdirSync(films).filter(f => f !== '_jobs' && existsSync(join(films, f, 'jobs')))
    .flatMap(f => readdirSync(join(films, f, 'jobs')).map(id => join(films, f, 'jobs', id)))
    .filter(d => existsSync(join(d, 'job.json')));
  for (const dir of dirs) {
    try { jobs.push({ dir, job: JSON.parse(readFileSync(join(dir, 'job.json'), 'utf8')) }); }
    catch (e) { bad.push(`${join(dir, 'job.json')}: ${e.message}`); }
  }
  return { jobs, bad };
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
  if (!Object.hasOwn(KINDS, o.kind ?? '')) die(`bad kind "${o.kind}": ${Object.keys(KINDS).join('|')}`);
  if (!/^[0-9a-f]{7,40}$/.test(o.sha ?? '')) die(`bad sha "${o.sha}"`);
  if (!FILM.test(o.film ?? '')) die(`bad film "${o.film}"`);
  const timeout = Number(o.timeout ?? KINDS[o.kind]);
  if (!(timeout > 0 && timeout <= 10_000)) die(`bad timeout "${o.timeout}": minutes, more than 0 and at most 10000`);
  return { ...o, timeout, cmd: argv.slice(sep + 1) };
}

function run(argv) {
  const o = parse(argv);
  const notify = notifier();
  const lim = limits();
  mkdirSync(IDS, { recursive: true });
  try { mkdirSync(join(IDS, o.id)); } catch (e) { if (e.code === 'EEXIST') die(`id ${o.id} was used already`); throw e; }
  const dir = join(ROOT, 'films', o.film, 'jobs', o.id);
  const out = join(dir, 'out');
  const cmd = o.cmd.map(a => a.replaceAll('{out}', out));
  mkdirSync(out, { recursive: true });
  mkdirSync(LOCKS, { recursive: true });
  const logFile = join(dir, 'run.log');
  const job = { id: o.id, kind: o.kind, sha: o.sha, by: env.PRO_BY || userInfo().username, cmd, slot: null,
    state: 'queued', queued: now(), waits: null, pid: null, started: null, heartbeat: null, ended: null, exit: null, out };
  const log = openSync(logFile, 'a');
  const child = spawn('perl', ['-e', HOLD, LOCKS, o.kind, String(lim[o.kind]), SLOTS, o.sha, ...cmd],
    { stdio: ['ignore', log, log, 'pipe'], env: { ...env, JOB_OUT: out }, detached: true });
  job.pid = child.pid;
  save(dir, job); board(job, 'queued');

  let timers = [];
  let lastSize = 0, lastGrow = Date.now();
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => {
    appendFileSync(logFile, `route: ${sig}, stopping the job\n`);
    try { child.kill('SIGTERM'); } catch {}
  });
  let pending = '';
  child.stdio[3].on('data', b => {
    const lines = (pending + b).split('\n');
    pending = lines.pop();
    for (const line of lines) {
      const w = /^waits (\S+)$/.exec(line);
      if (w && job.state === 'queued') { job.waits = w[1]; save(dir, job); }
      const m = /^got (\S+)$/.exec(line);
      if (m && job.state === 'queued') started(m[1]);
    }
  });
  function started(slot) {
    Object.assign(job, { slot, waits: null, state: 'running', started: now(), heartbeat: now() });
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
      try { child.kill('SIGTERM'); } catch {}
    }, o.timeout * 60_000));
  }
  // 'close' comes after the fd 3 pipe is drained, so a late "got <slot>" line is never lost.
  child.on('close', (code, sig) => {
    timers.forEach(t => clearInterval(t));
    const exit = code ?? 128 + (constants.signals[sig] ?? 0);
    Object.assign(job, { state: exit === 0 ? 'done' : 'failed', waits: null, ended: now(), exit });
    save(dir, job); board(job, job.state);
    writeFileSync(join(dir, exit === 0 ? 'DONE' : 'FAILED'), `${exit}\n`);
    const dur = job.started ? `${Math.round((Date.parse(job.ended) - Date.parse(job.started)) / 1000)}s` : '0s';
    notify(subject(job, exit === 0 ? `XONG ${dur} · ${out}` : `LỖI exit ${exit} · ${tail(logFile, 10).join(' | ')}`));
    process.exit(exit);
  });
}

const age = t => t ? `${Math.round((Date.now() - Date.parse(t)) / 60_000)}m` : '-';

// Reads only: a job whose holder is gone is shown "lost" and holds no slot; a silent heartbeat is shown "stalled".
function view(job) {
  if (['done', 'failed'].includes(job.state)) return job.state;
  if (!alive(job.pid)) return 'lost';
  if (job.state === 'running' && Date.now() - Date.parse(job.heartbeat) > STALL_HB_MS) return 'stalled';
  return job.state;
}

// The turnstile lets a waiting exclusive job in before any shared job still waiting for the machine.
const order = ({ job }) => [job.kind === 'exclusive' && job.waits === 'machine' ? 0 : 1, Date.parse(job.queued)];
const before = (a, b) => { const [x, y] = [order(a), order(b)]; return x[0] - y[0] || x[1] - y[1]; };

function status() {
  const all = allJobs();
  const jobs = all.jobs.map(j => ({ ...j, shown: view(j.job) }));
  const live = jobs.filter(j => ['running', 'stalled'].includes(j.shown) && j.job.slot);
  const queue = jobs.filter(j => j.shown === 'queued').sort(before);
  const done = jobs.filter(j => ['done', 'failed', 'lost'].includes(j.shown))
    .sort((a, b) => Date.parse(b.job.ended ?? b.job.queued) - Date.parse(a.job.ended ?? a.job.queued)).slice(0, 10);
  const slots = existsSync(SLOTS) ? readdirSync(SLOTS).filter(s => /^s\d+$/.test(s)).sort() : [];
  const used = new Set(live.map(j => j.job.slot));
  const lines = ['RUNNING', 'id\tkind\tslot\tstate\tage\tlast log'];
  for (const { dir, job, shown } of live) lines.push([job.id, job.kind, job.slot, shown, age(job.started), tail(join(dir, 'run.log'), 1)[0] ?? ''].join('\t'));
  lines.push('', 'QUEUE', 'pos\tid\tkind\twaits on');
  queue.forEach(({ job }, i) => lines.push([i + 1, job.id, job.kind, job.waits ?? '-'].join('\t')));
  lines.push('', 'LAST 10', 'id\tkind\tstate\texit\tended');
  for (const { job, shown } of done) lines.push([job.id, job.kind, shown, job.exit ?? '-', job.ended ?? '-'].join('\t'));
  lines.push('', `FREE SLOTS ${slots.filter(s => !used.has(s)).join(' ') || '-'}`);
  if (all.bad.length) lines.push('', 'BAD JOB FILES', ...all.bad);
  console.log(lines.join('\n'));
}

const argv = process.argv.slice(2);
if (argv[0] === 'status') status();
else if (spawnSync('perl', ['-v']).status !== 0) die('perl not found');
else run(argv);
