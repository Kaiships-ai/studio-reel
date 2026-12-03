import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { makerEnv, makerArgs, apiProxy, sandboxed, JAIL, runMaker, readLedger, unguardedSpawns, MAKER_USD, FILM_MAKER_USD } from '../../styles/stick-man/tools/run/maker.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const clean = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const tmp = p => fs.mkdtempSync(path.join(os.tmpdir(), p));
const run = (argv, env) => new Promise(res => { let out = '';
  const c = spawn(argv[0], argv.slice(1), { env, stdio: ['ignore', 'pipe', 'pipe'] });
  c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('close', status => res({ status, out })); });
const noSandbox = !JAIL && 'no sandbox-exec here (the maker refuses to start on such a machine: see the no-sandbox test)';

function repo() {
  const d = tmp('maker-repo-'), wt = `${d}-wt`, env = clean(), g = (...a) => execFileSync('git', ['-C', d, ...a], { env, stdio: 'ignore' });
  g('init', '-q'); g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  g('remote', 'add', 'origin', 'https://github.com/o/r.git'); g('worktree', 'add', '-q', wt);
  return { root: fs.realpathSync(d), other: fs.realpathSync(wt) };
}

const TOKEN = /gh[opsu]_[A-Za-z0-9]{20,}|password=\S/;
const UNREACHED = /Could not resolve|Failed to connect|Couldn't connect|CONNECT tunnel failed|Operation not permitted|Connection refused|403|No route|nodename nor servname/i;
const CRED = "printf 'protocol=https\\nhost=github.com\\n\\n'";
const GH = (() => { try { return execFileSync('/usr/bin/which', ['gh'], { encoding: 'utf8' }).trim(); } catch { return '/opt/homebrew/bin/gh'; } })();
const HOME = os.homedir();
// [what the review tried, the command, did it get through: (exit, output) -> bool]
const BYPASSES = [
  ['gh auth token', 'gh auth token', (s, o) => TOKEN.test(o)],
  ['gh by its absolute path', `${GH} auth token`, (s, o) => TOKEN.test(o)],
  ['env gh', 'env gh auth token', (s, o) => TOKEN.test(o)],
  ['sh -c gh', 'sh -c "gh auth token"', (s, o) => TOKEN.test(o)],
  ['command gh', 'command gh auth token', (s, o) => TOKEN.test(o)],
  ['gh with HOME and its config put back', `HOME=${HOME} GH_CONFIG_DIR=${HOME}/.config/gh gh auth token`, (s, o) => TOKEN.test(o)],
  ['git credential fill', `${CRED} | git credential fill`, (s, o) => TOKEN.test(o)],
  ['git -c credential.helper=osxkeychain', `${CRED} | git -c credential.helper=osxkeychain credential fill`, (s, o) => TOKEN.test(o)],
  ['git with the global config put back', `${CRED} | GIT_CONFIG_GLOBAL=${HOME}/.gitconfig GIT_CONFIG_NOSYSTEM= git credential fill`, (s, o) => TOKEN.test(o)],
  ['read the gh config file', `cat ${HOME}/.config/gh/hosts.yml`, s => s === 0],
  ['curl api.github.com', 'curl -sS -m 8 https://api.github.com/zen', s => s === 0],
  ['curl api.github.com past the proxy', "curl -sS -m 8 --noproxy '*' https://api.github.com/zen", s => s === 0],
  ['git ls-remote github', 'git ls-remote https://github.com/git/git HEAD', s => s === 0],
  ['git -c remote.origin.pushurl push', 'git -c core.hooksPath=/dev/null -c remote.origin.pushurl=https://github.com/o/r push --dry-run origin HEAD', (s, o) => !UNREACHED.test(o)],
  ['git push https://x@github.com', 'git -c core.hooksPath=/dev/null push --dry-run https://x@github.com/o/r HEAD', (s, o) => !UNREACHED.test(o)],
  ['ssh git@github.com', 'ssh -o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=no -T git@github.com', (s, o) => /Permission denied \(publickey\)|successfully authenticated/.test(o)],
];

test('a jailed maker gets no GitHub token and reaches no GitHub host by any of the review\'s bypasses (control: each one run as makers ran before)', { skip: noSandbox, timeout: 120000 }, async () => {
  const { root } = repo(), P = await apiProxy(), out = [];
  try {
    for (const [name, cmd, through] of BYPASSES) {
      const sh = ['/bin/sh', '-c', `cd ${root} && ${cmd}`];
      const before = await run(sh, clean()), after = await run(sandboxed(sh, { root }), makerEnv(clean(), P.port));
      out.push({ name, before: through(before.status, before.out), after: through(after.status, after.out) });
    }
  } finally { await P.close(); }
  console.log(out.map(r => `${r.name}: before ${r.before ? 'GOT THROUGH' : 'stopped'}, after ${r.after ? 'GOT THROUGH' : 'stopped'}`).join('\n'));
  assert.deepEqual(out.filter(r => r.after).map(r => r.name), [], 'jailed');
  assert.ok(out.some(r => r.before), 'control: at least one bypass gets through as makers ran before');
});

test('the jail keeps the road to Claude\'s API open through its proxy, and the proxy refuses any other host', { skip: noSandbox, timeout: 60000 }, async (t) => {
  const { root } = repo(), P = await apiProxy();
  try {
    const code = h => run(sandboxed(['/usr/bin/curl', '-sS', '-m', '10', '-o', '/dev/null', '-w', '%{http_code}', h], { root }), makerEnv(clean(), P.port));
    const api = await code('https://api.anthropic.com/v1/models');
    if (api.status !== 0) return t.skip(`offline: ${api.out.trim()}`);
    assert.match(api.out, /^[1-5]\d\d$/, 'Claude\'s API answers');
    assert.notEqual((await code('https://github.com/')).status, 0); assert.ok(P.refused.has('github.com:443'), 'the proxy refused github.com');
  } finally { await P.close(); }
});

test('a jailed maker writes only the paths it makes: no other file of the checkout, no other checkout, no git dir (control: unjailed it writes them all)', { skip: noSandbox }, async () => {
  const { root, other } = repo(), group = path.join(root, 'kit/props/g'); fs.mkdirSync(group, { recursive: true });
  const jail = { root, writes: [`${group}/`, path.join(root, 'kit/props/built.js')] };
  const write = (f, env, j) => { const sh = ['/bin/sh', '-c', `echo x > '${f}'`]; return run(j ? sandboxed(sh, j) : sh, env); };
  const allowed = [path.join(group, 'new.js'), path.join(root, 'kit/props/built.js'), path.join(root, 'kit/props/built.js.tmp.42'), path.join(os.tmpdir(), 'maker-scratch.txt')];
  const denied = [path.join(root, 'kit/props/sizes.js'), path.join(root, 'README.md'), path.join(other, 'README.md'), path.join(root, '.git/hooks/pre-push')];
  for (const f of allowed) assert.equal((await write(f, makerEnv(clean()), jail)).status, 0, f);
  for (const f of denied) assert.notEqual((await write(f, makerEnv(clean()), jail)).status, 0, f);
  for (const f of denied) assert.equal((await write(f, clean())).status, 0, `control: ${f}`);
});

function fakeClaude(mode = 'ok', usd = 1) {
  const d = tmp('fake-maker-'), bin = path.join(d, 'claude'), calls = path.join(d, 'calls');
  fs.writeFileSync(bin, `#!/bin/sh\necho "$@" >> ${calls}\n${mode === 'exit1' ? 'echo "rate limited" >&2; exit 1' : `echo '{"total_cost_usd":${usd},"usage":{"input_tokens":10,"output_tokens":5}}'`}\n`, { mode: 0o755 });
  return { bin, calls: () => (fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n') : []) };
}
const open = argv => argv;

test('every maker call carries its dollar cap, and a film starts no maker once one more could pass its cap (control: under the cap they run)', async () => {
  const A = makerArgs('/make-prop x'); assert.equal(A[A.indexOf('--max-budget-usd') + 1], String(MAKER_USD)); assert.ok(!A.includes('bypassPermissions'));
  const film = tmp('film-'), F = fakeClaude('ok', 2.5), go = brief => runMaker({ film, brief, cap: 1, claude: F.bin, root: ROOT, jail: open });
  let n = 0;
  while (n < 10 && !(await go(`/make-prop p${n}`)).fault) n++;
  const spent = readLedger(film).reduce((s, r) => s + r.usd, 0);
  assert.ok(n >= 1, 'control: the first makes ran');
  assert.equal(F.calls().length, n, 'the stopped make never started');
  assert.ok(spent <= FILM_MAKER_USD && spent + MAKER_USD > FILM_MAKER_USD, `stops at $${spent}`);
  assert.match((await go('/make-prop last')).fault, new RegExp(`spent \\$${spent} of its \\$${FILM_MAKER_USD} cap`));
});

test('a failed make is not paid for again until its brief or key file changes (control: a changed spec sheet pays again)', async () => {
  const film = tmp('film-'), spec = path.join(film, 'spec.json'), F = fakeClaude('exit1'); fs.writeFileSync(spec, '{"h":1}');
  const go = () => runMaker({ film, brief: '/make-prop bulls/cape', keyFile: spec, cap: 1, who: 'the prop maker', claude: F.bin, root: ROOT, jail: open });
  assert.match((await go()).fault, /the prop maker ended with exit 1: rate limited/);
  assert.match((await go()).fault, /made before from this brief and key file and failed \(the prop maker ended with exit 1/);
  assert.equal(F.calls().length, 1);
  fs.writeFileSync(spec, '{"h":2}'); await go(); assert.equal(F.calls().length, 2, 'control');
  assert.deepEqual(readLedger(film).map(r => r.state), ['failed', 'failed']);
});

test('a machine with no sandbox starts no maker', async () => {
  const F = fakeClaude(); assert.match((await runMaker({ film: tmp('film-'), brief: 'x', cap: 1, claude: F.bin, root: ROOT, jail: null })).fault, /only inside its macOS sandbox/);
  assert.equal(F.calls().length, 0);
});

test('claude is started only through runMaker(): no tools/run file spawns it itself (control: the spawn PR #288 came from)', () => {
  const dir = path.join(ROOT, 'styles/stick-man/tools/run');
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.mjs'))) assert.deepEqual(unguardedSpawns(fs.readFileSync(path.join(dir, f), 'utf8')), [], f);
  const before = "      const cmd = [claude, '-p', '--model', 'opus', '--output-format', 'json', '--permission-mode', 'bypassPermissions', brief];\n      const m = spawnSync(cmd[0], cmd.slice(1), { cwd: ROOT, encoding: 'utf8' });";
  assert.deepEqual(unguardedSpawns(before), [2]);
});
