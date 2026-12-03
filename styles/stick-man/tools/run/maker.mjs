// A headless maker (`claude -p` running /make-prop) runs inside a macOS sandbox (sandbox-exec) around its whole process tree.
// Claude logs in through `/usr/bin/security`, so the keychain stays readable.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import http from 'node:http'; import net from 'node:net';
import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';
import { spawn, execFile, execFileSync } from 'node:child_process';

export const MAKER_USD = 3;
export const FILM_MAKER_USD = 15;
export const MAKER_TOOLS = ['Bash', 'Read', 'Edit', 'Write', 'Glob', 'Grep', 'Skill', 'TodoWrite'];
export const API_HOSTS = /^(?:[a-z0-9-]+\.)*(?:anthropic\.com|claude\.ai|claude\.com)$/;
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

/** the pid of the process on the other end of a local TCP connection from `port` (lsof), or null */
const peerPid = port => new Promise(res => execFile('/usr/sbin/lsof', ['-nP', '-a', `-iTCP@127.0.0.1:${port}`, '-sTCP:ESTABLISHED', '-Fp'], { timeout: 5000 },
  (e, out) => res((out || '').split('\n').filter(l => l.startsWith('p')).map(l => +l.slice(1)).find(p => p !== process.pid) ?? null)));

/** a CONNECT proxy on 127.0.0.1 that tunnels port 443 of the hosts `allow` matches and refuses every other request; once
 *  `only(pid)` is called it tunnels only connections that process opened itself, so nothing the maker starts (a nested
 *  claude, node or curl) reaches the API past the maker's own dollar cap */
export function apiProxy(allow = API_HOSTS) {
  const refused = new Set(), socks = new Set(); let owner = null;
  const s = http.createServer((req, res) => { refused.add(req.headers.host || req.url); res.writeHead(403); res.end(); });
  s.on('connect', async (req, sock, head) => {
    socks.add(sock); sock.on('close', () => socks.delete(sock)); sock.on('error', () => {});
    const [host, port] = req.url.split(':'), pid = owner && await peerPid(sock.remotePort);
    if (!allow.test(host) || port !== '443' || (owner && pid !== owner)) { refused.add(owner && pid !== owner ? `${req.url} from pid ${pid}` : req.url); return sock.end('HTTP/1.1 403 Forbidden\r\n\r\n'); }
    const up = net.connect(443, host, () => { sock.write('HTTP/1.1 200 Connection Established\r\n\r\n'); up.write(head); up.pipe(sock); sock.pipe(up); });
    socks.add(up); up.on('close', () => socks.delete(up)); up.on('error', () => sock.destroy());
  });
  return new Promise(res => s.listen(0, '127.0.0.1', () => res({ port: s.address().port, refused, only: pid => { owner = pid; },
    close: () => new Promise(r => { for (const x of socks) x.destroy(); s.close(() => r()); }) })));
}

const real = p => { const parts = []; let q = path.resolve(p);
  while (!fs.existsSync(q)) { parts.unshift(path.basename(q)); q = path.dirname(q); }
  return path.join(fs.realpathSync(q), ...parts); };
const str = s => JSON.stringify(s), esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** every checkout of the repository at `root` and its git directory: the places a maker may not write, but for `writes` */
export function checkouts(root) {
  const g = o => execFileSync('git', ['-C', root, ...o], { encoding: 'utf8', env: makerEnv() }).trim();
  return [g(['rev-parse', '--path-format=absolute', '--git-common-dir']),
    ...g(['worktree', 'list', '--porcelain']).split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice(9))];
}

const TMP = [...new Set([os.tmpdir(), '/private/tmp'].map(real))];
/** the sandbox profile: every file write is refused but those to `writes` (dirs ending in /, or files, also by a temp
 *  file beside them) and to the temp dirs; inside the temp dirs a checkout of the repository and the film's ledger stay
 *  refused. The network is only `port` on 127.0.0.1 (the proxy). Claude needs no write to its own state to run (measured) */
export function profile({ root, writes = [], home = os.homedir(), port = null, film = null }) {
  const W = writes.map(w => w.endsWith('/') ? `(subpath ${str(real(w))})` : `(regex #"^${esc(real(w))}[^/]*$")`);
  const keep = [...checkouts(root).map(c => `(subpath ${str(real(c))})`), ...(film ? [`(regex #"^${esc(real(ledgerOf(film)))}")`] : [])];
  return `(version 1)
(allow default)
(deny network-outbound)
${port ? `(allow network-outbound (remote ip "localhost:${port}"))` : ''}
(deny process-exec (regex #"/gh$") (regex #"/git-credential-osxkeychain$"))
(deny file-read* ${['.config/gh', '.ssh', '.git-credentials', '.netrc'].map(f => `(subpath ${str(path.join(home, f))})`).join(' ')})
(deny file-write*)
(allow file-write* ${TMP.map(t => `(subpath ${str(t)})`).join(' ')} (regex #"^/dev/(null|zero|tty|dtracehelper|fd/)"))
(deny file-write* ${keep.join(' ')})
${W.length ? `(allow file-write* ${W.join(' ')})` : ''}
(deny appleevent-send)
(deny lsopen)
`;
}

export const sandboxed = (argv, o) => ['/usr/bin/sandbox-exec', '-p', profile(o), ...argv];
export const JAIL = process.platform === 'darwin' && fs.existsSync('/usr/bin/sandbox-exec') ? sandboxed : null;

const onPath = bin => bin.includes('/') ? fs.existsSync(bin) : (process.env.PATH || '').split(path.delimiter).some(d => fs.existsSync(path.join(d, bin)));
function run(argv, opts, ms, onSpawn = () => {}) {
  return new Promise(res => {
    let out = '', err = '', timedOut = false, done = false;
    const c = spawn(argv[0], argv.slice(1), { ...opts, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    onSpawn(c.pid);
    const end = r => { if (!done) { done = true; clearTimeout(t); res({ ...r, timedOut, stdout: out, stderr: err }); } };
    const t = setTimeout(() => { timedOut = true; try { process.kill(-c.pid, 'SIGTERM'); } catch { /* gone */ } }, ms);
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; });
    c.on('error', error => end({ error }));
    c.on('close', (status, signal) => { try { process.kill(-c.pid, 'SIGKILL'); } catch { /* none left */ } end({ status, signal }); });
  });
}

export const ledgerOf = film => path.join(film, 'makers.jsonl');
export const readLedger = film => { try { return fs.readFileSync(ledgerOf(film), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };
/** what a film's makers spent: each make's own cost, MAKER_USD for one that started and never wrote its end (a killed run) */
export const spentOf = rows => +rows.reduce((s, r) => s + (r.state !== 'started' ? r.usd || 0
  : rows.some(e => e.run === r.run && e.state !== 'started') ? 0 : MAKER_USD), 0).toFixed(4);
export const makeKey = (brief, keyFile) => crypto.createHash('sha256').update(brief).update('\0')
  .update(keyFile && fs.existsSync(keyFile) ? crypto.createHash('sha256').update(fs.readFileSync(keyFile)).digest('hex') : '').digest('hex');

const CODE = /\.(m|c)?js$/;
/** the code files and links a maker may write (under the dirs of `code`) -> Map(file -> sha256 | link) */
function codeFiles(code) {
  const M = new Map(), walk = (d, keep) => { for (const e of fs.existsSync(d) ? fs.readdirSync(d, { withFileTypes: true }) : []) {
    const f = path.join(d, e.name); if (!keep(e.name)) continue;
    if (e.isSymbolicLink()) M.set(f, `a link to ${fs.readlinkSync(f)}`);
    else if (e.isDirectory()) walk(f, () => true); else if (CODE.test(e.name)) M.set(f, crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex')); } };
  for (const c of code) c.endsWith('/') ? walk(c, () => true) : walk(path.dirname(c), n => n.startsWith(path.basename(c)));
  return M;
}

/** one paid make: -> { usd, tokens, fault } (fault null when it made the thing and `check` found nothing wrong). A `started`
 *  row goes into the film's makers.jsonl before it runs and its end row after; a failed row with the same key stops a rerun
 *  before it pays. `code`: the files and dirs of `writes` that something imports next; every code file the maker wrote
 *  there passes codeFaults before `check` runs. */
export async function runMaker({ film, brief, keyFile = null, writes = [], code = writes, cap, who = 'the maker', claude = 'claude', root, check = () => null, jail = JAIL }) {
  const rows = readLedger(film), key = makeKey(brief, keyFile), spent = spentOf(rows);
  const failed = rows.find(r => r.key === key && r.state === 'failed');
  if (failed) return { usd: 0, tokens: 0, fault: `made before from this brief and key file and failed (${failed.why}); not paid again: delete its row in ${ledgerOf(film)} to retry` };
  if (spent + MAKER_USD > FILM_MAKER_USD) return { usd: 0, tokens: 0, fault: `the film's makers spent $${spent} of its $${FILM_MAKER_USD} cap and one more may cost $${MAKER_USD}: not started` };
  if (!jail) return { usd: 0, tokens: 0, fault: `${who} runs only inside its macOS sandbox (/usr/bin/sandbox-exec), which this machine lacks: not started` };
  if (!onPath(claude)) return { usd: 0, tokens: 0, fault: `${who} "${claude}" is not installed or not on PATH (spawn ${claude} ENOENT)` };
  const P = await apiProxy(), t = Date.now(), id = crypto.randomUUID(), before = codeFiles(code);
  const row = o => fs.appendFileSync(ledgerOf(film), JSON.stringify({ at: new Date(t).toISOString(), run: id, key, brief: brief.slice(0, 200), ...o }) + '\n');
  fs.mkdirSync(film, { recursive: true }); row({ state: 'started' });
  const m = await run(jail([claude, ...makerArgs(brief)], { root, writes, port: P.port, film }), { cwd: root, env: makerEnv(process.env, P.port) }, cap * 60000, P.only);
  await P.close();
  let usd = m.error ? 0 : MAKER_USD, tokens = 0, J = null;
  try { J = JSON.parse(m.stdout); const u = J.usage || {}; usd = +(J.total_cost_usd || 0).toFixed(4);
    tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0); } catch { /* killed: its cost is unknown, so it counts the cap */ }
  const made = [...codeFiles(code)].filter(([f, h]) => before.get(f) !== h).map(([f]) => f);
  const bad = (await Promise.all(made.map(async f => (fs.lstatSync(f).isSymbolicLink() ? ['a link, not code'] : await codeFaults(fs.readFileSync(f, 'utf8'), f))
    .map(e => `${path.relative(root, f)}: ${e}`)))).flat();
  const fault = m.timedOut || m.signal ? `not made within its ${cap} min cap`
    : m.error ? `${who} "${claude}" could not start: ${m.error.code || m.error.message}`
      : m.status !== 0 ? `${who} ended with exit ${m.status}: ${(m.stderr || '').trim().slice(-300)}`
        : J?.is_error ? `${who} stopped: ${J.subtype || 'error'}`
          : bad.length ? `${who} wrote code that reaches past the kit, not run: ${bad.join('; ')}` : check();
  row({ s: +((Date.now() - t) / 1000).toFixed(1), usd, tokens, state: fault ? 'failed' : 'made', ...(fault ? { why: fault.slice(0, 300) } : {}), refused: [...P.refused] });
  return { usd, tokens, fault };
}

const STICK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const IMPORT_OK = /^(three(\/addons\/[\w/.-]+\.js)?|#(engine|kit|motion-lib)\/[\w/.-]+\.js|\/styles\/stick-man\/kit\/[\w/.-]+\.js)$/;
const GLOBALS = new Set(['process', 'globalThis', 'global', 'require', 'module', 'exports', 'eval', 'Function', 'Reflect', 'Proxy', 'fetch',
  'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'WebAssembly', 'Buffer', 'Deno', 'Bun', 'arguments']);
// properties that lead from any value to the Function constructor, a prototype, a stack frame or a node binding
const PROPS = ['constructor', 'prototype', '__proto__', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__',
  'getPrototypeOf', 'setPrototypeOf', 'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'prepareStackTrace', 'captureStackTrace',
  'getThis', 'getFunction', 'caller', 'callee', 'getBuiltinModule', 'binding', '_linkedBinding', 'dlopen', 'mainModule'];
const PROP_WORD = new RegExp(`\\b(${PROPS.join('|')}|process|globalThis)\\b`);

/** what in a module the maker wrote reaches past the kit -> [why].
 *  It may import only three, the kit and the engine (the aliases, /styles/stick-man/kit/, or a relative .js file inside
 *  styles/stick-man/), never import() or import.meta, never name GLOBALS, never a PROPS property, in code or in a string. */
export async function codeFaults(src, file) {
  const [{ parse }, { full }] = await Promise.all([import('acorn'), import('acorn-walk')]);
  let ast; try { ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module' }); } catch (e) { return [`does not parse: ${e.message}`]; }
  const E = [], ok = spec => IMPORT_OK.test(spec) && !spec.includes('..')
    || /^\.\.?\//.test(spec) && spec.endsWith('.js') && path.resolve(path.dirname(file), spec).startsWith(STICK + path.sep);
  const key = k => k && !k.computed && (k.type === 'Identifier' ? k.name : typeof k.value === 'string' ? k.value : null);
  full(ast, n => {
    if (n.source && /^(Import|Export(Named|All))Declaration$/.test(n.type) && !ok(n.source.value)) E.push(`imports ${n.source.value}`);
    else if (n.type === 'ImportExpression') E.push('a dynamic import()');
    else if (n.type === 'MetaProperty' && n.meta.name === 'import') E.push('import.meta');
    else if (n.type === 'Identifier' && (GLOBALS.has(n.name) || PROPS.includes(n.name))) E.push(`names ${n.name}`);
    else if (n.type === 'MemberExpression' && !n.computed && PROPS.includes(n.property.name)) E.push(`reaches .${n.property.name}`);
    else if (/^(Property|PropertyDefinition|MethodDefinition)$/.test(n.type) && n.kind !== 'constructor' && !n.computed && PROPS.includes(key(n.key))) E.push(`defines ${key(n.key)}`);
    else if (n.type === 'ObjectPattern') for (const p of n.properties) if (p.type === 'Property' && PROPS.includes(key(p.key))) E.push(`takes ${key(p.key)}`);
    const str = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? n.value.cooked ?? '' : null;
    if (str != null && PROP_WORD.test(str)) E.push(`the string "${str.slice(0, 40)}" names ${str.match(PROP_WORD)[1]}`);
  });
  return [...new Set(E)];
}

export const HARDEN = path.join(STICK, 'tools/run/harden.mjs');
export const HARDENED = (env = process.env) => ({ ...env, NODE_OPTIONS: `${env.NODE_OPTIONS || ''} --import="${HARDEN}"`.trim() });

const SPAWN = /\b(spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)\s*\(\s*([^,)]*)/g;
/** the lines of a source that start claude (a spawn or exec whose program is a claude string, a name holding one, or cmd[0]
 *  of an array that starts with one) -> [line] */
export function claudeSpawns(src) {
  const named = new Set(['claude', ...[...src.matchAll(/\b(\w+)\s*=\s*[^;\n]*['"`]claude\b/gi)].map(m => m[1])]);
  const arrays = new Set([...src.matchAll(/\b(\w+)\s*=\s*\[\s*([\w.]+|['"`][^'"`]*['"`])/g)].filter(m => /claude/i.test(m[2]) || named.has(m[2])).map(m => m[1]));
  return src.split('\n').flatMap((l, i) => [...l.matchAll(SPAWN)].some(([, , a]) => /claude/i.test(a) || named.has(a.trim())
    || [...arrays].some(x => a.trim() === `${x}[0]`)) ? [i + 1] : []);
}
