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

export const makerArgs = (brief, { model = 'opus', budget = MAKER_USD } = {}) => ['-p', '--model', model, '--effort', 'medium', '--output-format', 'json', '--permission-mode', 'acceptEdits',
  '--max-budget-usd', String(budget), '--strict-mcp-config', '--tools', MAKER_TOOLS.join(','), '--allowedTools', ...MAKER_TOOLS, '--', brief];

const peerPid = port => new Promise(res => execFile('/usr/sbin/lsof', ['-nP', '-a', `-iTCP@127.0.0.1:${port}`, '-sTCP:ESTABLISHED', '-Fp'], { timeout: 5000 },
  (e, out) => res((out || '').split('\n').filter(l => l.startsWith('p')).map(l => +l.slice(1)).find(p => p !== process.pid) ?? null)));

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

export function checkouts(root) {
  const g = o => execFileSync('git', ['-C', root, ...o], { encoding: 'utf8', env: makerEnv() }).trim();
  return [g(['rev-parse', '--path-format=absolute', '--git-common-dir']),
    ...g(['worktree', 'list', '--porcelain']).split('\n').filter(l => l.startsWith('worktree ')).map(l => l.slice(9))];
}

const TMP = [...new Set([os.tmpdir(), '/private/tmp'].map(real))];
// Claude logs in through `/usr/bin/security`, so the keychain stays readable.
// Claude needs no write to its own state to run (measured)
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
(deny user-preference-write)
(deny appleevent-send)
(deny lsopen)
`;
}

export const sandboxed = (argv, o) => ['/usr/bin/sandbox-exec', '-p', profile(o), ...argv];
export const JAIL = process.platform === 'darwin' && fs.existsSync('/usr/bin/sandbox-exec') ? sandboxed : null;

export const json = s => { try { return JSON.parse(s); } catch { return null; } };
const kill = (pid, sig) => { try { process.kill(pid, sig); return true; } catch { return false; } };
const onPath = bin => bin.includes('/') ? fs.existsSync(bin) : (process.env.PATH || '').split(path.delimiter).some(d => fs.existsSync(path.join(d, bin)));
const procs = () => new Promise(res => execFile('ps', ['-A', '-o', 'pid=,ppid=,lstart='], { timeout: 5000 }, (e, out) =>
  res((out || '').split('\n').map(l => l.match(/^\s*(\d+)\s+(\d+)\s+(.+?)\s*$/)).filter(Boolean).map(m => [+m[1], +m[2], m[3]]))));
const descend = (T, kin) => { let n; do { n = kin.size; for (const [p, pp, at] of T) if (kin.has(pp) && !kin.has(p)) kin.set(p, at); } while (kin.size > n); };
const cwdIn = dir => new Promise(res => execFile('lsof', ['-n', '-w', '-d', 'cwd', '-Fpn'], { timeout: 15000, maxBuffer: 16 << 20 }, (e, out) => {
  let pid = 0; const hit = [];
  for (const l of (out || '').split('\n')) if (l[0] === 'p') pid = +l.slice(1); else if (l[0] === 'n' && (l.slice(1) === dir || l.startsWith(`n${dir}/`))) hit.push(pid);
  res(hit); }));

function runTracked(argv, opts, ms, onSpawn = () => {}) {
  return new Promise(res => {
    let out = '', err = '', timedOut = false, done = false, busy = false;
    const c = spawn(argv[0], argv.slice(1), { ...opts, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    onSpawn(c.pid);
    const kin = new Map([[c.pid, null]]), poll = () => { if (!busy) { busy = true; procs().then(T => { busy = false; descend(T, kin); }); } };
    const tick = setInterval(poll, 250); poll();
    const end = r => { if (!done) { done = true; clearTimeout(t); clearInterval(tick); res({ ...r, kin, timedOut, stdout: out, stderr: err }); } };
    const t = setTimeout(() => { timedOut = true; kill(-c.pid, 'SIGTERM'); }, ms);
    c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { err += d; });
    c.on('error', error => end({ error }));
    c.on('close', (status, signal) => { kill(-c.pid, 'SIGKILL'); end({ status, signal }); });
  });
}

async function sweep(kin, dir) {
  const killed = new Set();
  for (let i = 0; i < 5; i++) {
    const T = await procs(); descend(T, kin);
    const hit = [...new Set([...T.filter(([p, , at]) => kin.get(p) === at).map(([p]) => p), ...await cwdIn(dir)])].filter(p => p !== process.pid);
    if (!hit.length) break;
    for (const p of hit) if (kill(p, 'SIGKILL')) killed.add(p);
    await new Promise(r => setTimeout(r, 100));
  }
  return killed.size;
}

export const ledgerOf = film => path.join(film, 'makers.jsonl');
export const readLedger = film => { try { return fs.readFileSync(ledgerOf(film), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l)); } catch { return []; } };
export const spentOf = rows => +rows.reduce((s, r) => s + (r.state !== 'started' ? r.usd || 0
  : rows.some(e => e.run === r.run && e.state !== 'started') ? 0 : MAKER_USD), 0).toFixed(4);
export const makeKey = (brief, keyFile) => crypto.createHash('sha256').update(brief).update('\0')
  .update(keyFile && fs.existsSync(keyFile) ? crypto.createHash('sha256').update(fs.readFileSync(keyFile)).digest('hex') : '').digest('hex');

export const COPIED_WHOLE = ['package.json', 'kit', 'styles/stick-man', 'test'];
function mirror(from, to, seeds) {
  fs.mkdirSync(to, { recursive: true });
  for (const e of fs.readdirSync(from)) {
    if (e === '.git') continue;
    const f = path.join(from, e), t = path.join(to, e);
    if (seeds.includes(f)) fs.cpSync(f, t, { recursive: true, verbatimSymlinks: true });
    else if (seeds.some(s => s.startsWith(f + path.sep))) mirror(f, t, seeds);
    else fs.symlinkSync(f, t);
  }
}
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
function tree(dir, M = new Map(), at = '') {
  for (const e of fs.readdirSync(path.join(dir, at), { withFileTypes: true })) {
    const r = path.join(at, e.name), f = path.join(dir, r);
    if (e.isSymbolicLink()) M.set(r, `link ${fs.readlinkSync(f)}`); else if (e.isDirectory()) tree(dir, M, r); else M.set(r, e.isFile() ? sha(fs.readFileSync(f)) : 'special');
  }
  return M;
}
const LITTER = /(^|\/)(__pycache__|\.DS_Store)(\/|$)/;
const LINE = /\r\n|[\r\n\u2028\u2029]/;
export function grows(before, after) {
  const A = after.split(LINE); let i = 0;
  for (const l of before.split(LINE)) { while (i < A.length && A[i] !== l) i++; if (i++ >= A.length) return false; }
  return true;
}

const parseModule = async src => { const [{ parse }, walk] = await Promise.all([import('acorn'), import('acorn-walk')]);
  try { return [parse(src, { ecmaVersion: 'latest', sourceType: 'module' }), walk]; } catch { return [null, walk]; } };
const ENTRY = /^[a-z0-9-]+\/[a-z0-9-]+$/;
const keyName = k => k && (k.type === 'Identifier' ? k.name : typeof k.value === 'string' ? k.value : null);
export async function entryNames(src) {
  const [ast] = await parseModule(src), N = new Set();
  for (const s of ast?.body || []) for (const d of s.type === 'ExportNamedDeclaration' && s.declaration?.declarations || [])
    for (const p of d.init?.type === 'ObjectExpression' ? d.init.properties : []) if (p.type === 'Property' && !p.computed && ENTRY.test(keyName(p.key))) N.add(keyName(p.key));
  return N;
}
const SHARED = ['Math', 'Object', 'Array', 'JSON', 'Number', 'String', 'Symbol', 'Date', 'Promise', 'Map', 'Set', 'WeakMap', 'RegExp', 'Error', 'console', 'document', 'window', 'self'];
const OBJECT_WRITE = /^(assign|defineProperty|defineProperties|setPrototypeOf|freeze|seal|preventExtensions)$/;
const MUTATORS = new Set(['push', 'unshift', 'splice', 'sort', 'reverse', 'fill', 'copyWithin', 'pop', 'shift', 'set', 'delete', 'clear', 'add']);
const ids = p => !p ? [] : p.type === 'Identifier' ? [p.name] : p.type === 'ObjectPattern' ? p.properties.flatMap(q => ids(q.value ?? q.argument))
  : p.type === 'ArrayPattern' ? p.elements.flatMap(ids) : p.type === 'RestElement' ? ids(p.argument) : p.type === 'AssignmentPattern' ? ids(p.left) : [];
const targets = p => !p ? [] : p.type === 'ObjectPattern' ? p.properties.flatMap(q => targets(q.value ?? q.argument)) : p.type === 'ArrayPattern' ? p.elements.flatMap(targets)
  : p.type === 'RestElement' ? targets(p.argument) : p.type === 'AssignmentPattern' ? targets(p.left) : [p];
const rootOf = n => { while (n && (n.type === 'MemberExpression' || n.type === 'ChainExpression')) n = n.type === 'ChainExpression' ? n.expression : n.object; return n?.type === 'Identifier' ? n.name : null; };
function bindings(ast) {
  const B = new Set(), I = new Set();
  for (const s of ast?.body || []) {
    const d = s.declaration || s;
    if (s.type === 'ImportDeclaration') for (const x of s.specifiers) I.add(x.local.name);
    else if (d.type === 'VariableDeclaration') for (const v of d.declarations) for (const n of ids(v.id)) B.add(n);
    else if (d.id?.name) B.add(d.id.name);
  }
  return { B, I };
}
async function kitTouches(src, names, had) {
  const C = new Map(), [ast, { full }] = await parseModule(src), hit = k => C.set(k, (C.get(k) || 0) + 1);
  if (!ast) return C;
  const { I } = bindings(ast), shared = new Set([...had, ...I, ...SHARED]), text = n => src.slice(n.start, n.end).replace(/\s+/g, '');
  const into = n => shared.has(rootOf(n));
  const adds = (t, n) => n.operator === '=' && t.type === 'MemberExpression' && t.object.type === 'Identifier' && t.computed
    && typeof t.property.value === 'string' && ENTRY.test(t.property.value) && !names.has(t.property.value);
  full(ast, n => {
    const str = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? n.value.cooked
      : /^(Property|PropertyDefinition|MethodDefinition)$/.test(n.type) && !n.computed ? keyName(n.key) : null;
    if (str != null && names.has(str)) hit(`names '${str}' again (an entry the kit has)`);
    const wrote = t => hit(`writes ${text(t)} (a shared object: a maker only adds new entries)`);
    if (n.type === 'AssignmentExpression') { for (const t of targets(n.left)) if (into(t) && !adds(t, n)) wrote(t); }
    else if (/^For(In|Of)Statement$/.test(n.type) && n.left.type !== 'VariableDeclaration') { for (const t of targets(n.left)) if (into(t)) wrote(t); }
    else if (n.type === 'UpdateExpression' || n.type === 'UnaryExpression' && n.operator === 'delete') { if (into(n.argument)) wrote(n.argument); }
    else if (n.type === 'CallExpression' && n.callee.type === 'MemberExpression' && !n.callee.computed) {
      const { object: o, property: { name: m } } = n.callee;
      if (o.type === 'Identifier' && o.name === 'Object' && OBJECT_WRITE.test(m) && n.arguments[0] && into(n.arguments[0])
        && !(m === 'assign' && n.arguments.length === 2 && n.arguments[0].type === 'Identifier' && n.arguments[1].type === 'Identifier' && !had.has(n.arguments[1].name))) wrote(n.arguments[0]);
      else if (MUTATORS.has(m) && into(o) && !(m === 'push' && o.type === 'Identifier')) wrote(n.callee);
    }
  });
  return C;
}
async function touchesOld(prior, after, names) {
  const [pa] = await parseModule(prior), { B, I } = bindings(pa), had = new Set([...B, ...I]);
  const [Bc, Ac] = await Promise.all([kitTouches(prior, names, had), kitTouches(after, names, had)]);
  return [...Ac].filter(([k, n]) => n > (Bc.get(k) || 0)).map(([k]) => k);
}

const FINGERPRINT = `import crypto from 'node:crypto';
const fp = (v, seen = new Set()) => {
  if (typeof v === 'function' || v instanceof RegExp) return typeof v + ' ' + String(v);
  if (v === null || typeof v !== 'object') return typeof v + ' ' + String(v);
  if (seen.has(v)) return 'cycle'; seen.add(v);
  const s = Array.isArray(v) ? '[' + v.map(x => fp(x, seen)).join(',') + ']' : '{' + Reflect.ownKeys(v).map(k => { const d = Object.getOwnPropertyDescriptor(v, k);
    return (d.enumerable ? '' : '~') + JSON.stringify(String(k)) + ':' + ('value' in d ? fp(d.value, seen) : 'get ' + String(d.get) + ' set ' + String(d.set)); }).join(',') + '}';
  seen.delete(v); return s; };
const [files, built, names] = process.argv.slice(1).map(a => JSON.parse(a));
const reg = {};
for (const f of files) reg[f] = Object.fromEntries(Object.entries(await import(f)).map(([n, v]) =>
  [n, Array.isArray(v) ? ['list', v.map(x => fp(x))] : v && typeof v === 'object' && !(v instanceof RegExp) ? ['map', Object.fromEntries(Object.keys(v).map(k => [k, fp(v[k])]))] : ['value', fp(v)]]));
const out = {};
if (built) {
  let seed = 1; Math.random = () => { seed = seed * 16807 % 2147483647; return (seed - 1) / 2147483646; };
  const ctx = log => new Proxy({}, { get: (_, k) => (...a) => { log.push([String(k), ...a.map(String)]); return k === 'measureText' ? { width: 10 } : { addColorStop: (...b) => log.push(['stop', ...b.map(String)]) }; },
    set: (_, k, v) => { log.push(['=', String(k), String(v)]); return true; } });
  globalThis.document = { createElement: () => { const c = { width: 0, height: 0, log: [] }; c.getContext = () => ctx(c.log); return c; } };
  const SKIP = new Set(['uuid', 'id', 'version', 'parent', '_listeners']);
  const dump = (h, v, seen) => {
    if (v === null || typeof v !== 'object' && typeof v !== 'function') return void h.update(typeof v + String(v) + ';');
    if (typeof v === 'function') return void h.update('fn ' + String(v) + ';');
    if (seen.has(v)) return void h.update('#' + seen.get(v) + ';');
    seen.set(v, seen.size);
    if (ArrayBuffer.isView(v)) return void h.update(v.constructor.name).update(new Uint8Array(v.buffer, v.byteOffset, v.byteLength));
    h.update('{');
    for (const k of Reflect.ownKeys(v)) if (!SKIP.has(k)) { const d = Object.getOwnPropertyDescriptor(v, k); h.update(String(k) + ':'); dump(h, 'value' in d ? d.value : [d.get, d.set], seen); }
    h.update('}');
  };
  const M = await import(built);
  const build = n => { seed = 1; const h = crypto.createHash('sha256');
    try { dump(h, M.builtGroup(n), new Map()); return h.digest('hex'); } catch (e) { return 'throws ' + String(e?.message ?? e); } };
  for (const n of names || Object.keys(M.BUILT)) out[n] = [build(n), build(n)];
}
process.stdout.write(JSON.stringify({ reg, out }));`;
function registries(root, files, built = null, names = null) {
  try { return JSON.parse(execFileSync(process.execPath, ['--input-type=module', '-e', FINGERPRINT, ...[files, built, names].map(a => JSON.stringify(a))], { cwd: root, env: HARDENED(), encoding: 'utf8', timeout: 60000, maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'pipe'] })); }
  catch (e) { return `${(e.stderr || e.message || '').trim().split('\n').slice(-2).join(' | ')}`; }
}
const outputChanges = (before, after) => Object.entries(before).flatMap(([n, [one, two]]) =>
  after[n]?.[0] !== one ? [`${n} builds something else now`] : after[n][1] !== two ? [`${n} builds something else when built again`] : []);
export function entryChanges(before, after, rel = f => f) {
  const F = [];
  for (const [f, E] of Object.entries(before)) for (const [n, [kind, v]] of Object.entries(E)) {
    const [k2, w] = after[f]?.[n] || [], at = `${rel(f)} ${n}`;
    if (k2 !== kind) F.push(`${at} is gone or no longer a ${kind}`);
    else if (kind === 'map') F.push(...Object.keys(v).filter(k => w[k] !== v[k]).map(k => `${at}['${k}'] ${k in w ? 'changed' : 'is gone'}`));
    else if (kind === 'list') { if (v.some((x, i) => w[i] !== x)) F.push(`${at} changed a row it had (a list gains rows only at its end)`); }
    else if (w !== v) F.push(`${at} changed`);
  }
  return F;
}

export const NOTES = { entries: 5000, files: 100, bytes: 50 << 20 };
function copyNotes(from, to) {
  const top = fs.lstatSync(from, { throwIfNoEntry: false });
  if (!top?.isDirectory()) return;
  let entries = 0, files = 0, bytes = 0;
  const walk = (d, t) => {
    if (fs.realpathSync(d) !== d) return;
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (++entries > NOTES.entries) return;
      const f = path.join(d, e.name);
      if (e.isDirectory()) { walk(f, path.join(t, e.name)); continue; }
      if (!e.isFile() || !/\.(md|png|jpe?g)$/i.test(e.name) || files >= NOTES.files) continue;
      let fd; try { fd = fs.openSync(f, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW); } catch { continue; }
      try { const st = fs.fstatSync(fd); if (!st.isFile() || bytes + st.size > NOTES.bytes) continue;
        const b = fs.readFileSync(fd);
        fs.mkdirSync(t, { recursive: true }); fs.writeFileSync(path.join(t, e.name), b); files++; bytes += st.size; } finally { fs.closeSync(fd); }
    }
  };
  walk(from, to);
}

export async function runMaker({ film, brief, keyFile = null, root, take: { own = [], grow = [], built = null } = {}, notes = null, cap, who = 'the maker', claude = 'claude',
  model = 'opus', budget = MAKER_USD, check = () => null, jail = JAIL }) {
  const rows = readLedger(film), key = makeKey(brief, keyFile), spent = spentOf(rows);
  const failed = rows.find(r => r.key === key && r.state === 'failed');
  if (failed) return { usd: 0, tokens: 0, took: [], fault: `made before from this brief and key file and failed (${failed.why}); not paid again: delete its row in ${ledgerOf(film)} to retry` };
  if (spent + MAKER_USD > FILM_MAKER_USD) return { usd: 0, tokens: 0, took: [], fault: `the film's makers spent $${spent} of its $${FILM_MAKER_USD} cap and one more may cost $${MAKER_USD}: not started` };
  if (!jail) return { usd: 0, tokens: 0, took: [], fault: `${who} runs only inside its macOS sandbox (/usr/bin/sandbox-exec), which this machine lacks: not started` };
  if (!onPath(claude)) return { usd: 0, tokens: 0, took: [], fault: `${who} "${claude}" is not installed or not on PATH (spawn ${claude} ENOENT)` };
  const back = [...own.map(f => [path.relative(root, f), false]), ...grow.map(f => [path.relative(root, f), true])];
  const S = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'maker-')));
  mirror(root, S, [...COPIED_WHOLE.map(s => path.join(root, s)), ...back.map(([r]) => path.dirname(path.join(root, r)))]);
  fs.mkdirSync(path.join(S, 'out'));
  const base = tree(S), was = new Map(back.map(([r]) => [r, fs.existsSync(path.join(root, r)) ? fs.readFileSync(path.join(root, r)) : null]));
  const P = await apiProxy(), t = Date.now(), id = crypto.randomUUID();
  const row = o => fs.appendFileSync(ledgerOf(film), JSON.stringify({ at: new Date(t).toISOString(), run: id, key, brief: brief.slice(0, 200), ...o }) + '\n');
  fs.mkdirSync(film, { recursive: true }); row({ state: 'started' });
  const m = await runTracked(jail([claude, ...makerArgs(brief, { model, budget })], { root, writes: [`${S}/`], port: P.port, film }), { cwd: S, env: makerEnv(process.env, P.port) }, cap * 60000, P.only);
  await P.close();
  const killed = await sweep(m.kin, S);
  const J = json(m.stdout), u = J?.usage || {}, cost = J?.total_cost_usd;
  const usd = m.error ? 0 : typeof cost === 'number' && Number.isFinite(cost) ? +cost.toFixed(4) : budget;
  const tokens = (u.input_tokens || 0) + (u.output_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
  const now = tree(S), changed = [...new Set([...base.keys(), ...now.keys()])].filter(r => base.get(r) !== now.get(r));
  const stray = changed.filter(r => !back.some(([b]) => b === r) && !r.startsWith(`out${path.sep}`) && !LITTER.test(r));
  const hand = new Map(), bad = [], names = new Set();
  for (const [r, isGrow] of back) if (isGrow && was.get(r)) for (const k of await entryNames(was.get(r).toString('utf8'))) names.add(k);
  for (const [r, isGrow] of back.filter(([r]) => changed.includes(r))) {
    const f = path.join(S, r), st = fs.lstatSync(f, { throwIfNoEntry: false });
    if (!st?.isFile() || !r.endsWith('.js')) { bad.push(`${r}: ${st ? 'not a regular .js file' : 'deleted'}`); continue; }
    const bytes = fs.readFileSync(f), prior = was.get(r), dst = path.join(root, r), there = fs.existsSync(dst) ? fs.readFileSync(dst) : null;
    bad.push(...(await codeFaults(bytes.toString('utf8'), dst, path.join(root, 'styles/stick-man'))).map(e => `${r}: ${e}`));
    if (isGrow && prior && !grows(prior.toString('utf8'), bytes.toString('utf8'))) bad.push(`${r}: drops or changes a line it had (a shared file may only gain whole lines)`);
    bad.push(...(await touchesOld(prior ? prior.toString('utf8') : '', bytes.toString('utf8'), names)).map(k => `${r}: ${k}`));
    if (!(there === null ? prior === null : prior !== null && there.equals(prior))) bad.push(`${r}: changed in the checkout while the maker ran`);
    hand.set(r, bytes);
  }
  const fault = m.timedOut || m.signal ? `not made within its ${cap} min cap`
    : m.error ? `${who} "${claude}" could not start: ${m.error.code || m.error.message}`
      : m.status !== 0 ? `${who} ended with exit ${m.status}: ${(m.stderr || '').trim().slice(-300)}`
        : J?.is_error ? `${who} stopped: ${J.subtype || 'error'}`
          : stray.length ? `${who} wrote outside what it may hand back, nothing taken: ${stray.slice(0, 8).join(', ')}${stray.length > 8 ? ` and ${stray.length - 8} more` : ''}`
            : bad.length ? `${who} wrote code that may not come back, nothing taken: ${bad.join('; ')}`
              : takeBack(root, hand, was, back.filter(([r, isGrow]) => isGrow && was.get(r)).map(([r]) => path.join(root, r)), built, check);
  if (notes && !fault) copyNotes(path.join(S, 'out'), notes);
  fs.rmSync(S, { recursive: true, force: true });
  const took = fault ? [] : [...hand.keys()];
  row({ s: +((Date.now() - t) / 1000).toFixed(1), usd, tokens, state: fault ? 'failed' : 'made', took, killed, ...(fault ? { why: fault.slice(0, 300) } : {}), refused: [...P.refused] });
  return { usd, tokens, fault, took };
}

function takeBack(root, hand, was, shared, built, check) {
  if (!hand.size) return check();
  const before = shared.length || built ? registries(root, shared, built) : { reg: {}, out: {} };
  if (typeof before === 'string') return `the shared files do not load before the take: ${before}`;
  const undo = () => { for (const [r] of hand) { const dst = path.join(root, r), prior = was.get(r); if (prior === null) fs.rmSync(dst, { force: true }); else fs.writeFileSync(dst, prior); } };
  for (const [r, bytes] of hand) { const dst = path.join(root, r); fs.mkdirSync(path.dirname(dst), { recursive: true }); fs.writeFileSync(dst, bytes); }
  const moved = [...hand].filter(([r, bytes]) => sha(fs.readFileSync(path.join(root, r))) !== sha(bytes)).map(([r]) => r);
  const after = moved.length || !(shared.length || built) ? { reg: {}, out: {} } : registries(root, shared, built, built && Object.keys(before.out));
  const changes = typeof after === 'string' ? [`the shared files do not load after the maker: ${after}`]
    : [...entryChanges(before.reg, after.reg, f => path.relative(root, f)), ...outputChanges(before.out, after.out)];
  const fault = moved.length ? `${moved.join(', ')} changed between the scan and the check`
    : changes.length ? `the maker changed an entry the kit has, nothing taken: ${changes.slice(0, 8).join('; ')}` : check();
  if (fault) undo();
  return fault;
}

const STICK = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const IMPORT_OK = /^(three(\/addons\/[\w/.-]+\.js)?|#(engine|kit|motion-lib)\/[\w/.-]+\.js|\/styles\/stick-man\/kit\/[\w/.-]+\.js)$/;
const GLOBALS = new Set(['process', 'globalThis', 'global', 'require', 'module', 'exports', 'eval', 'Function', 'Reflect', 'Proxy', 'fetch',
  'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker', 'WebAssembly', 'Buffer', 'Deno', 'Bun', 'arguments']);
const ESCAPE_PROPS = ['constructor', 'prototype', '__proto__', '__defineGetter__', '__defineSetter__', '__lookupGetter__', '__lookupSetter__',
  'getPrototypeOf', 'setPrototypeOf', 'getOwnPropertyDescriptor', 'getOwnPropertyDescriptors', 'prepareStackTrace', 'captureStackTrace',
  'getThis', 'getFunction', 'caller', 'callee', 'getBuiltinModule', 'binding', '_linkedBinding', 'dlopen', 'mainModule'];
const PROP_WORD = new RegExp(`\\b(${ESCAPE_PROPS.join('|')}|process|globalThis)\\b`);

export async function codeFaults(src, file, stick = STICK) {
  const [{ parse }, { full }] = await Promise.all([import('acorn'), import('acorn-walk')]);
  let ast; try { ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module' }); } catch (e) { return [`does not parse: ${e.message}`]; }
  const E = [], ok = spec => IMPORT_OK.test(spec) && !spec.includes('..')
    || /^\.\.?\//.test(spec) && spec.endsWith('.js') && path.resolve(path.dirname(file), spec).startsWith(stick + path.sep);
  const key = k => k && !k.computed && (k.type === 'Identifier' ? k.name : typeof k.value === 'string' ? k.value : null);
  full(ast, n => {
    if (n.source && /^(Import|Export(Named|All))Declaration$/.test(n.type) && !ok(n.source.value)) E.push(`imports ${n.source.value}`);
    else if (n.type === 'ImportExpression') E.push('a dynamic import()');
    else if (n.type === 'MetaProperty' && n.meta.name === 'import') E.push('import.meta');
    else if (n.type === 'Identifier' && (GLOBALS.has(n.name) || ESCAPE_PROPS.includes(n.name))) E.push(`names ${n.name}`);
    else if (n.type === 'MemberExpression' && !n.computed && ESCAPE_PROPS.includes(n.property.name)) E.push(`reaches .${n.property.name}`);
    else if (/^(Property|PropertyDefinition|MethodDefinition)$/.test(n.type) && n.kind !== 'constructor' && !n.computed && ESCAPE_PROPS.includes(key(n.key))) E.push(`defines ${key(n.key)}`);
    else if (n.type === 'ObjectPattern') for (const p of n.properties) if (p.type === 'Property' && ESCAPE_PROPS.includes(key(p.key))) E.push(`takes ${key(p.key)}`);
    const str = n.type === 'Literal' && typeof n.value === 'string' ? n.value : n.type === 'TemplateElement' ? n.value.cooked ?? '' : null;
    if (str != null && PROP_WORD.test(str)) E.push(`the string "${str.slice(0, 40)}" names ${str.match(PROP_WORD)[1]}`);
  });
  return [...new Set(E)];
}

export const HARDEN = path.join(STICK, 'tools/run/harden.mjs');
export const HARDENED = (env = process.env) => ({ ...env, NODE_OPTIONS: `${env.NODE_OPTIONS || ''} --import="${HARDEN}"`.trim() });

const SPAWN = /\b(spawn|spawnSync|exec|execSync|execFile|execFileSync|fork)\s*\(\s*([^,)]*)/g;
export function claudeSpawns(src) {
  const named = new Set(['claude', ...[...src.matchAll(/\b(\w+)\s*=\s*[^;\n]*['"`]claude\b/gi)].map(m => m[1])]);
  const arrays = new Set([...src.matchAll(/\b(\w+)\s*=\s*\[\s*([\w.]+|['"`][^'"`]*['"`])/g)].filter(m => /claude/i.test(m[2]) || named.has(m[2])).map(m => m[1]));
  return src.split('\n').flatMap((l, i) => [...l.matchAll(SPAWN)].some(([, , a]) => /claude/i.test(a) || named.has(a.trim())
    || [...arrays].some(x => a.trim() === `${x}[0]`)) ? [i + 1] : []);
}
