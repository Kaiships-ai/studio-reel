// A headless maker (`claude -p` running /make-prop) runs inside a macOS sandbox (sandbox-exec) around its whole process tree:
// the network only through a local proxy to Claude's API hosts, gh and the git keychain helper cannot start, the GitHub and
// SSH config files cannot be read, and in this repository's checkouts only the files it makes can be written.
// Claude logs in through `/usr/bin/security`, so the keychain stays readable: a token read from it has no road to GitHub.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import net from 'node:net';
import crypto from 'node:crypto';
import { spawn, execFileSync } from 'node:child_process';

export const MAKER_USD = 3;        // per call; the measured makes cost $0.6-1.7
export const FILM_MAKER_USD = 15;  // every make of one film, reruns included
export const MAKER_TOOLS = ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'Skill', 'TodoWrite'];
export const API_HOSTS = /^(?:[a-z0-9-]+\.)*(?:anthropic\.com|claude\.ai|claude\.com)$/;
const BLENDER_MCP_PORT = 9876;
const DROP = ['GH_TOKEN', 'GITHUB_TOKEN', 'GH_ENTERPRISE_TOKEN', 'GITHUB_ENTERPRISE_TOKEN', 'SSH_AUTH_SOCK',
  'CLAUDE_CODE_MESSAGING_SOCKET', 'CLAUDE_CODE_MESSAGING_TOKEN', 'GIT_CONFIG_PARAMETERS', 'GIT_CONFIG_COUNT'];

export function makerEnv(env = process.env, port = null) {
  const E = Object.fromEntries(Object.entries(env).filter(([k]) => !DROP.includes(k) && !/^GIT_CONFIG_(KEY|VALUE)_\d+$/.test(k)));
  Object.assign(E, { GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'credential.helper', GIT_CONFIG_VALUE_0: '',
    GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '/usr/bin/false', SSH_ASKPASS: '/usr/bin/false', GH_PROMPT_DISABLED: '1', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1' });
  if (port) for (const k of ['HTTPS_PROXY', 'HTTP_PROXY', 'ALL_PROXY']) { E[k] = E[k.toLowerCase()] = `http://127.0.0.1:${port}`; }
  if (port) E.NO_PROXY = E.no_proxy = 'localhost,127.0.0.1';
  return E;
}

export const makerArgs = brief => ['-p', '--model', 'opus', '--effort', 'medium', '--output-format', 'json', '--permission-mode', 'acceptEdits',
  '--max-budget-usd', String(MAKER_USD), '--strict-mcp-config', '--tools', MAKER_TOOLS.join(','), '--allowedTools', ...MAKER_TOOLS, '--', brief];

/** a CONNECT proxy on 127.0.0.1 that tunnels port 443 of the hosts `allow` matches and refuses every other request */
export function apiProxy(allow = API_HOSTS) {
  const refused = new Set(), socks = new Set();
  const s = http.createServer((req, res) => { refused.add(req.headers.host || req.url); res.writeHead(403); res.end(); });
  s.on('connect', (req, sock, head) => {
    socks.add(sock); sock.on('close', () => socks.delete(sock)); sock.on('error', () => {});
    const [host, port] = req.url.split(':');
    if (!allow.test(host) || port !== '443') { refused.add(req.url); return sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
    const up = net.connect(443, host, () => { sock.write('HTTP/1.1 200 Connection Established\r\n\r\n'); up.write(head); up.pipe(sock); sock.pipe(up); });
    socks.add(up); up.on('close', () => socks.delete(up)); up.on('error', () => sock.destroy());
  });
  return new Promise(res => s.listen(0, '127.0.0.1', () => res({ port: s.address().port, refused,
    close: () => new Promise(r => { for (const x of socks) x.destroy(); s.close(() => r()); }) })));
}

const real = p => { const parts = []; let q = path.resolve(p);
  while (!fs.existsSync(q)) { parts.unshift(path.basename(q)); q = path.dirname(q); }
  return path.join(fs.realpathSync(q), ...parts); };
const str = s => JSON.stringify(s);
const rx = s => `"^${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}"`;

/** every checkout of the repository at `root` and its git directory: the places a maker may not write, but for `writes` */
export function checkouts(root) {
  const g = o => execFileSync('git', ['-C', root, ...o], { encoding: 'utf8', env: makerEnv() }).trim();
  return [g(['rev-parse', '--path-format=absolute', '--git-common-dir']),
    ...g(['worktree', 'list', '--porcelain']).split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice(9))];
}

/** the sandbox profile: `writes` are dirs (ending in /) or files (with any suffix, so a write by temp file and rename passes) */
export function profile({ root, writes = [], home = os.homedir() }) {
  const W = writes.map(w => w.endsWith('/') ? `(subpath ${str(real(w))})` : `(regex #${rx(real(w))})`);
  return `(version 1)
(allow default)
(deny network-outbound)
(allow network-outbound (remote ip "localhost:*"))
(deny network-outbound (remote ip "localhost:${BLENDER_MCP_PORT}"))
(deny process-exec (regex #"/gh$") (regex #"/git-credential-osxkeychain$"))
(deny file-read* ${['.config/gh', '.ssh', '.git-credentials', '.netrc'].map(f => `(subpath ${str(path.join(home, f))})`).join(' ')})
(deny file-write* ${checkouts(root).map(c => `(subpath ${str(real(c))})`).join(' ')})
${W.length ? `(allow file-write* ${W.join(' ')})` : ''}
(deny appleevent-send)
(deny lsopen)
`;
}

export const sandboxed = (argv, o) => ['/usr/bin/sandbox-exec', '-p', profile(o), ...argv];
export const JAIL = process.platform === 'darwin' && fs.existsSync('/usr/bin/sandbox-exec') ? sandboxed : null;

const onPath = bin => bin.includes('/') ? fs.existsSync(bin) : (process.env.PATH || '').split(path.delimiter).some(d => fs.existsSync(path.join(d, bin)));
function run(argv, opts, ms) {
  return new Promise(res => {
    let out = '', err = '', timedOut = false, done = false;
    const c = spawn(argv[0], argv.slice(1), { ...opts, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const end = r => { if (!done) { done = true; clearTimeout(t); res({ ...r, timedOut, stdout: out, stderr: err }); } };
    const t = setTimeout(() => { timedOut = true; try { process.kill(-c.pid, 'SIGTERM'); } catch { /* gone */ } }, ms);
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; });
    c.on('error', error => end({ error })); c.on('close', (status, signal) => end({ status, signal }));
  });
}

export const ledgerOf = film => path.join(film, 'makers.jsonl');
export const readLedger = film => { try { return fs.readFileSync(ledgerOf(film), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };
export const makeKey = (brief, keyFile) => crypto.createHash('sha256').update(brief).update('\0')
  .update(keyFile && fs.existsSync(keyFile) ? crypto.createHash('sha256').update(fs.readFileSync(keyFile)).digest('hex') : '').digest('hex');

/** one paid make: -> { usd, tokens, fault } (fault null when it made the thing and `check` found nothing wrong).
 *  Every make that ran is a row of the film's makers.jsonl; a failed row with the same key stops a rerun before it pays. */
export async function runMaker({ film, brief, keyFile = null, writes = [], cap, who = 'the maker', claude = 'claude', root, check = () => null, jail = JAIL }) {
  const rows = readLedger(film), key = makeKey(brief, keyFile), spent = +rows.reduce((s, r) => s + (r.usd || 0), 0).toFixed(4);
  const failed = rows.find(r => r.key === key && r.state === 'failed');
  if (failed) return { usd: 0, tokens: 0, fault: `made before from this brief and key file and failed (${failed.why}); not paid again: delete its row in ${ledgerOf(film)} to retry` };
  if (spent + MAKER_USD > FILM_MAKER_USD) return { usd: 0, tokens: 0, fault: `the film's makers spent $${spent} of its $${FILM_MAKER_USD} cap and one more may cost $${MAKER_USD}: not started` };
  if (!jail) return { usd: 0, tokens: 0, fault: `${who} runs only inside its macOS sandbox (/usr/bin/sandbox-exec), which this machine lacks: not started` };
  if (!onPath(claude)) return { usd: 0, tokens: 0, fault: `${who} "${claude}" is not installed or not on PATH (spawn ${claude} ENOENT)` };
  const P = await apiProxy(), t = Date.now();
  const m = await run(jail([claude, ...makerArgs(brief)], { root, writes }), { cwd: root, env: makerEnv(process.env, P.port) }, cap * 60000);
  await P.close();
  let usd = 0, tokens = 0, J = null;
  try { J = JSON.parse(m.stdout); const u = J.usage || {}; usd = +(J.total_cost_usd || 0).toFixed(4);
    tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); } catch { /* killed: no usage */ }
  const fault = m.timedOut || m.signal ? `not made within its ${cap} min cap`
    : m.error ? `${who} "${claude}" could not start: ${m.error.code || m.error.message}`
      : m.status !== 0 ? `${who} ended with exit ${m.status}: ${(m.stderr || '').trim().slice(-300)}`
        : J?.is_error ? `${who} stopped: ${J.subtype || 'error'}` : check();
  fs.mkdirSync(film, { recursive: true });
  fs.appendFileSync(ledgerOf(film), JSON.stringify({ at: new Date(t).toISOString(), s: +((Date.now() - t) / 1000).toFixed(1), key, brief: brief.slice(0, 200),
    usd, tokens, state: fault ? 'failed' : 'made', ...(fault ? { why: fault.slice(0, 300) } : {}), refused: [...P.refused] }) + '\n');
  return { usd, tokens, fault };
}

/** lines of a tools/run source that start claude themselves instead of through runMaker() */
export const unguardedSpawns = src => src.split('\n').flatMap((l, i) => /spawn(Sync)?\((claude\b|cmd\[0\])/.test(l) ? [i + 1] : []);
