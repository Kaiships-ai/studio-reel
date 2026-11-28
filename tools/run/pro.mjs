// tools/run/pro.mjs: a heavy job on the Mac Pro, started by ONE non-interactive ssh, never typed into a terminal.
//   node tools/run/pro.mjs start --id <job> --sha <commit> [--host pro] [--ffmpeg] -- <script.mjs> [args]
//   node tools/run/pro.mjs watch --id <job> [--host pro] [--idle 300]
//   node tools/run/pro.mjs clean --id <job> [--host pro]      removes the job's worktree, keeps its logs; refuses a running job
//   node tools/run/pro.mjs job --id <job> [--ffmpeg] -- <script.mjs> [args]          what start runs there, under nohup
// The Pro has one stable checkout, ~/studio-reel-pro, with the node_modules every job shares. start fetches into it and adds a
// detached worktree of <commit> at ~/studio-reel-pro-jobs/<job> with that node_modules linked in: never a fresh clone, never
// ~/Desktop or ~/stick-sync. A job owns /tmp/pro-jobs/<job>/ (PRO_JOBS moves it, a used id is refused): out.log is the script's
// output, run.log holds a queued line, the start line, a heartbeat every 30 s (the script's state, how long its output has been
// quiet) and last `exit N`; pid is the script's pid. job runs preflight.mjs --pro (with --ffmpeg for a job that runs ffmpeg),
// then takes the machine lock (machinelock.mjs, the one journeys.mjs takes), then runs the script with no stdin. watch exits 0
// while the job is queued or runs, or after `exit 0`; 1 when it exited non-zero, its output sat quiet over --idle s, a process of
// it is stopped (state T, the ffmpeg-reads-the-tty hang) or the runner died without `exit`.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { start } from '../../kit/env.mjs';
import { takeLock } from './machinelock.mjs';
import { facts, problems } from './preflight.mjs';

export const BEAT_S = +(process.env.PRO_BEAT_S || 30);
export const QUEUED_S = 600;   // a fetch and a worktree add on the Pro, not the 3 missed beats of a running job
const SELF = 'tools/run/pro.mjs';
export const WAIT_S = 120;                       // how long start waits on the Pro for the script to begin
export const SSH_TIMEOUT_MS = (WAIT_S + 60) * 1000; // past that wait plus a fetch and a worktree add, so ssh never cuts the wait off
const jobs = () => process.env.PRO_JOBS || '/tmp/pro-jobs';
const jobDir = id => { if (!/^[\w.-]+$/.test(id || '')) throw new Error(`a job id is letters, digits, . _ -: got ${id}`); return join(jobs(), id); };
// The one exit line: "<time> exit N", maybe followed by why (preflight, locked: ..., signal SIG). Every reader of run.log matches only this,
// since the start line holds the script's args, which may say " exit ".
export const EXIT_LINE = /^\S+ exit (\d+)(?: .*)?$/;
const EXIT_ERE = "'^[^ ]+ exit [0-9]+( .*)?$'";
const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

/** The one command line ssh runs on the Pro: a login shell (node is not on a bare ssh PATH there), detached, no stdin.
 *  Paths are built on the Pro from $HOME, so a local ~ never reaches it. `mkdir` of the job folder is the claim on the id.
 *  Only the node line goes to the background: `a && b &` would background a subshell that keeps ssh's stdout open. */
export function remoteCommand({ id, sha, args, ffmpeg = false }) {
  jobDir(id);
  if (!/^[0-9a-f]{7,40}$/.test(sha || '')) throw new Error(`--sha is a commit id: got ${sha}`);
  const inner = [PLACES(id),
    `mkdir -p "\${J%/*}" && mkdir "$J" || { echo "job id ${id} is taken: $J keeps its logs (pick a new id; clean --id ${id} removes only its worktree)" >&2; exit 5; }`,
    // A worktree left from before (a reboot cleared $PRO_JOBS) is not this start's: never touch it.
    `[ -e "$W" ] && { rmdir "$J"; echo "worktree $W already exists from an earlier job ${id}: not touched (pick a new id, or clean --id ${id})" >&2; exit 5; }`,
    `log() { echo "$(date -u +%Y-%m-%dT%H:%M:%S.000Z) $1" >> "$J/run.log"; }; log "queued ${sha} in $W"`,
    `{ git -C "$C" fetch -q origin && mkdir -p "\${W%/*}" && git -C "$C" worktree add -q --detach "$W" ${sha}; } >>"$J/nohup.log" 2>&1 || { tail -5 "$J/nohup.log" >&2; rm -rf "$J"; echo "no worktree of ${sha} from $C: job id ${id} is free again" >&2; exit 1; }`,
    `ln -s "$C/node_modules" "$W/node_modules" && cd "$W" || { ${DROP}; rm -rf "$J"; echo "no node_modules link in $W: job id ${id} is free again" >&2; exit 1; }`,
    `nohup node ${SELF} job --id ${id}${ffmpeg ? ' --ffmpeg' : ''} -- ${args.map(q).join(' ')} </dev/null >>"$J/nohup.log" 2>&1 &`,
    // Wait until the script starts (its pid file) or the runner stops at preflight or the lock: then the worktree is dropped and start fails.
    `n=0; while [ ! -e "$J/pid" ] && ! grep -Eq ${EXIT_ERE} "$J/run.log" && [ $n -lt ${WAIT_S * 10} ]; do n=$((n+1)); sleep 0.1; done`,
    `if [ ! -e "$J/pid" ] && grep -Eq ${EXIT_ERE} "$J/run.log"; then grep -E -e ${EXIT_ERE} -e '^[^ ]+ preflight ' "$J/run.log" >&2; ${DROP}; echo "job id ${id} keeps its log in $J: retry with a new id" >&2; exit "$(grep -E ${EXIT_ERE} "$J/run.log" | tail -1 | cut -d' ' -f3)"; fi`].join('\n');
  return `exec $SHELL -lc ${q(inner)}`;
}
const DROP = 'rm -f "$W/node_modules"; git -C "$C" worktree remove --force "$W" 2>/dev/null; rm -rf "$W"; git -C "$C" worktree prune';
const PLACES = id => `C="\${PRO_CHECKOUT:-$HOME/studio-reel-pro}"; W="\${PRO_WORKTREES:-$HOME/studio-reel-pro-jobs}/${id}"; export PRO_JOBS="\${PRO_JOBS:-/tmp/pro-jobs}"; J="$PRO_JOBS/${id}"`;
const ssh = (host, cmd) => spawnSync(process.env.PRO_SSH || 'ssh', ['-n', '-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', host, cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: SSH_TIMEOUT_MS });

function startJob({ id, sha, host = 'pro', ffmpeg }, args) {
  if (!sha || !args.length) { console.error('start needs --id, --sha and -- <script> [args]'); return 2; }
  const r = ssh(host, remoteCommand({ id, sha, args, ffmpeg: !!ffmpeg }));
  if (r.status === null || r.error) { console.error(`${id} state unknown on ${host}: ssh ended without a status (${r.error?.code || r.signal}); run \`node ${SELF} watch --id ${id} --host ${host}\`\n${r.stderr || ''}`); return 1; }
  if (r.status !== 0) { console.error(`${id} did not start on ${host} (${r.status ?? r.error?.code}): ${r.stderr}`); return r.status || 1; }
  console.log(`started ${id} on ${host}: /tmp/pro-jobs/${id}/run.log, worktree ~/studio-reel-pro-jobs/${id}\nwatch: node ${SELF} watch --id ${id} --host ${host}`);
  return 0;
}

function job({ id, ffmpeg }, args) {
  const dir = jobDir(id); mkdirSync(dir, { recursive: true });
  if (existsSync(join(dir, 'run.log')) && / start node /.test(readFileSync(join(dir, 'run.log'), 'utf8'))) { console.error(`job id ${id} already ran: ${dir} (pick another id)`); process.exit(5); }
  const log = s => appendFileSync(join(dir, 'run.log'), `${new Date().toISOString()} ${s}\n`);
  const end = (n, why = '') => { log(`exit ${n}${why ? ` ${why}` : ''}`); process.exit(n); };
  log(`start node ${args.join(' ')} in ${process.cwd()} runner ${process.pid}`);
  const ps = problems(facts(), { pro: true, ffmpeg: !!ffmpeg });
  for (const p of ps) log(`preflight ✗ ${p.id}: ${p.what} (fix: ${p.fix})`);
  if (ps.length) end(3, 'preflight');
  const lock = takeLock(`pro.mjs job ${id}`);
  if (lock.held) end(4, `locked: pid ${lock.held} (${lock.what}) has the machine`);
  const outLog = join(dir, 'out.log'), out = openSync(outLog, 'a');
  const child = start('node', args, { stdio: ['ignore', out, out] });
  writeFileSync(join(dir, 'pid'), String(child.pid));
  const beat = setInterval(() => log(`heartbeat script ${child.pid} ${tree(child.pid).map(p => `${p.comm}:${p.stat}`).join(' ')} output quiet ${quiet(outLog)} s`), BEAT_S * 1000);
  child.on('exit', (code, sig) => { clearInterval(beat); end(code ?? 1, sig ? `signal ${sig}` : ''); });
}

const quiet = f => (existsSync(f) ? Math.round((Date.now() - statSync(f).mtimeMs) / 1000) : null);
/** The process and every descendant, as { pid, ppid, stat, comm }. */
function tree(root) {
  const r = spawnSync('ps', ['-A', '-o', 'pid=,ppid=,stat=,comm='], { encoding: 'utf8' });
  const all = (r.stdout || '').split('\n').map(l => l.trim().match(/^(\d+)\s+(\d+)\s+(\S+)\s+(.*)$/)).filter(Boolean).map(m => ({ pid: +m[1], ppid: +m[2], stat: m[3], comm: m[4].split('/').pop() }));
  const out = all.filter(p => p.pid === root);
  for (let i = 0; i < out.length; i++) out.push(...all.filter(p => p.ppid === out[i].pid));
  return out;
}

/** Pure: a job's state from its run.log, its output's quiet seconds and its process tree. */
export function verdict({ runLog, quietS, procs, idleS = 300, beatS = BEAT_S, now = Date.now() }) {
  const lines = runLog.trim().split('\n').filter(Boolean), last = lines.at(-1) || '';
  const exit = EXIT_LINE.exec(last);
  if (exit) return +exit[1] === 0 ? { state: 'done', bad: false, line: last } : { state: 'failed', bad: true, line: lines.filter(l => /^\S+ preflight ✗ /.test(l) || EXIT_LINE.test(l)).join('\n') };
  const stopped = procs.filter(p => p.stat.startsWith('T'));
  if (stopped.length) return { state: 'stopped', bad: true, line: `${stopped.map(p => `${p.comm} pid ${p.pid} state ${p.stat}`).join(', ')} (a process waiting on a terminal: run it with no stdin)` };
  const beatAge = (now - Date.parse(last.split(' ')[0])) / 1000;
  if (/^\S+ queued /.test(last)) return beatAge > QUEUED_S ? { state: 'lost', bad: true, line: `queued ${Math.round(beatAge)} s ago and never started (limit ${QUEUED_S} s): ${last}` } : { state: 'queued', bad: false, line: last };
  if (!procs.length && beatAge > 3 * beatS) return { state: 'lost', bad: true, line: `the runner died: no exit line, last word ${Math.round(beatAge)} s ago: ${last}` };
  if (quietS != null && quietS > idleS) return { state: 'idle', bad: true, line: `no output for ${quietS} s (limit ${idleS})` };
  return { state: 'running', bad: false, line: last };
}

const onPro = (host, line) => { const r = ssh(host, `exec $SHELL -lc ${q(line)}`); process.stdout.write(r.stdout || ''); process.stderr.write(r.stderr || ''); return r.status ?? 1; };
function watch({ id, host, idle = 300 }) {
  if (host) { jobDir(id); return onPro(host, `${PLACES(id)}\ncd "$W" 2>/dev/null || cd "$C"\nnode ${SELF} watch --id ${id} --idle ${+idle}`); }
  const dir = jobDir(id), runLog = existsSync(join(dir, 'run.log')) ? readFileSync(join(dir, 'run.log'), 'utf8') : '';
  if (!runLog) { console.error(`no job ${id} in ${dir}`); return 1; }
  const pid = existsSync(join(dir, 'pid')) ? +readFileSync(join(dir, 'pid'), 'utf8') : 0;
  const v = verdict({ runLog, quietS: quiet(join(dir, 'out.log')), procs: pid ? tree(pid) : [], idleS: +idle });
  console.log(`${id} ${v.state}: ${v.line}`);
  return v.bad ? 1 : 0;
}

function clean({ id, host = 'pro' }) {
  jobDir(id);
  return onPro(host, `${PLACES(id)}
tail -1 "$J/run.log" 2>/dev/null | grep -Eq ${EXIT_ERE} || for p in $(cat "$J/pid" 2>/dev/null) $(sed -n 's/.* runner \\([0-9]*\\)$/\\1/p' "$J/run.log" 2>/dev/null); do kill -0 "$p" 2>/dev/null && { echo "${id} still runs (pid $p): not cleaned" >&2; exit 1; }; done
[ -e "$W" ] || { echo "no worktree $W (already clean, logs in $J)"; exit 0; }
${DROP} && echo "removed $W (logs kept in $J)"`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), dash = argv.indexOf('--'), own = dash < 0 ? argv : argv.slice(0, dash), args = dash < 0 ? [] : argv.slice(dash + 1);
  const o = {}; for (let i = 1; i < own.length; i++) { const k = own[i].replace(/^--/, ''); if (k === 'ffmpeg') o.ffmpeg = true; else o[k] = own[++i]; }
  const RUN = { start: startJob, job, watch, clean };
  if (!RUN[own[0]]) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split(/\n(?!\/\/)/)[0].replace(/^\/\/ ?/gm, '')); process.exitCode = own[0] ? 2 : 0; }
  else { const code = RUN[own[0]](o, args); if (typeof code === 'number') process.exitCode = code; }
}
