// tools/run/pro.mjs: a heavy job on the Mac Pro, started by ONE non-interactive ssh, never typed into a terminal.
//   node tools/run/pro.mjs start --id <job> --cwd <worktree on the Pro> [--host pro] -- <script.mjs> [args]
//   node tools/run/pro.mjs watch --id <job> [--host pro --cwd <worktree>] [--idle 300]
//   node tools/run/pro.mjs job --id <job> -- <script.mjs> [args]          what start runs there, under nohup
// A job owns /tmp/pro-jobs/<id>/ (PRO_JOBS moves it): out.log is the script's output, run.log holds the start line, a heartbeat
// every 30 s (the script's state, how long its output has been quiet) and last `exit N`; pid is the script's pid.
// job runs preflight.mjs --pro, then takes the machine lock (machinelock.mjs, the one journeys.mjs takes), then runs the
// script with no stdin. watch exits 0 while the job runs or after `exit 0`; 1 when it exited non-zero, its output sat
// quiet over --idle s, a process of it is stopped (state T, the ffmpeg-reads-the-tty hang) or the runner died without `exit`.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, openSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { start } from '../../kit/env.mjs';
import { takeLock } from './machinelock.mjs';
import { facts, problems } from './preflight.mjs';

export const BEAT_S = +(process.env.PRO_BEAT_S || 30);
const SELF = 'tools/run/pro.mjs';
const jobs = () => process.env.PRO_JOBS || '/tmp/pro-jobs';
const jobDir = id => { if (!/^[\w.-]+$/.test(id || '')) throw new Error(`a job id is letters, digits, . _ -: got ${id}`); return join(jobs(), id); };
const q = s => `'${String(s).replace(/'/g, `'\\''`)}'`;

/** The one command line ssh runs on the Pro: a login shell (node is not on a bare ssh PATH there), detached, no stdin.
 *  Only the node line goes to the background: `a && b &` would background a subshell that keeps ssh's stdout open. */
export function remoteCommand({ id, cwd, args }) {
  const dir = jobDir(id), inner = `cd ${q(cwd)} && mkdir -p ${q(dir)} || exit 1; PRO_JOBS=${q(jobs())} nohup node ${SELF} job --id ${q(id)} -- ${args.map(q).join(' ')} </dev/null >>${q(join(dir, 'nohup.log'))} 2>&1 &`;
  return `exec $SHELL -lc ${q(inner)}`;
}
const ssh = (host, cmd) => spawnSync(process.env.PRO_SSH || 'ssh', ['-n', '-T', '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', host, cmd], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });

function startJob({ id, cwd, host = 'pro' }, args) {
  if (!cwd || !args.length) { console.error('start needs --id, --cwd and -- <script> [args]'); return 2; }
  const r = ssh(host, remoteCommand({ id, cwd, args }));
  if (r.status !== 0) { console.error(`ssh ${host} failed (${r.status ?? r.error?.code}): ${r.stderr}`); return 1; }
  console.log(`started ${id} on ${host}: ${jobDir(id)}/run.log\nwatch: node ${SELF} watch --id ${id} --host ${host} --cwd ${cwd}`);
  return 0;
}

function job({ id }, args) {
  const dir = jobDir(id); mkdirSync(dir, { recursive: true });
  const log = s => appendFileSync(join(dir, 'run.log'), `${new Date().toISOString()} ${s}\n`);
  const end = (n, why = '') => { log(`exit ${n}${why ? ` ${why}` : ''}`); process.exit(n); };
  log(`start node ${args.join(' ')} in ${process.cwd()} runner ${process.pid}`);
  const ps = problems(facts(), { pro: true });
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
  const exit = /^\S+ exit (\d+)(.*)$/.exec(last);
  if (exit) return +exit[1] === 0 ? { state: 'done', bad: false, line: last } : { state: 'failed', bad: true, line: lines.filter(l => / preflight ✗ | exit /.test(l)).join('\n') };
  const stopped = procs.filter(p => p.stat.startsWith('T'));
  if (stopped.length) return { state: 'stopped', bad: true, line: `${stopped.map(p => `${p.comm} pid ${p.pid} state ${p.stat}`).join(', ')} (a process waiting on a terminal: run it with no stdin)` };
  const beatAge = (now - Date.parse(last.split(' ')[0])) / 1000;
  if (!procs.length && beatAge > 3 * beatS) return { state: 'lost', bad: true, line: `the runner died: no exit line, last word ${Math.round(beatAge)} s ago: ${last}` };
  if (quietS != null && quietS > idleS) return { state: 'idle', bad: true, line: `no output for ${quietS} s (limit ${idleS})` };
  return { state: 'running', bad: false, line: last };
}

function watch({ id, host, cwd, idle = 300 }) {
  if (host) { const r = ssh(host, `exec $SHELL -lc ${q(`cd ${q(cwd)} && PRO_JOBS=${q(jobs())} node ${SELF} watch --id ${q(id)} --idle ${+idle}`)}`); process.stdout.write(r.stdout); process.stderr.write(r.stderr); return r.status ?? 1; }
  const dir = jobDir(id), runLog = existsSync(join(dir, 'run.log')) ? readFileSync(join(dir, 'run.log'), 'utf8') : '';
  if (!runLog) { console.error(`no job ${id} in ${dir}`); return 1; }
  const pid = existsSync(join(dir, 'pid')) ? +readFileSync(join(dir, 'pid'), 'utf8') : 0;
  const v = verdict({ runLog, quietS: quiet(join(dir, 'out.log')), procs: pid ? tree(pid) : [], idleS: +idle });
  console.log(`${id} ${v.state}: ${v.line}`);
  return v.bad ? 1 : 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2), dash = argv.indexOf('--'), own = dash < 0 ? argv : argv.slice(0, dash), args = dash < 0 ? [] : argv.slice(dash + 1);
  const o = {}; for (let i = 1; i < own.length; i += 2) o[own[i].replace(/^--/, '')] = own[i + 1];
  const RUN = { start: startJob, job, watch };
  if (!RUN[own[0]]) { console.log(readFileSync(fileURLToPath(import.meta.url), 'utf8').split(/\n(?!\/\/)/)[0].replace(/^\/\/ ?/gm, '')); process.exitCode = own[0] ? 2 : 0; }
  else { const code = RUN[own[0]](o, args); if (typeof code === 'number') process.exitCode = code; }
}
