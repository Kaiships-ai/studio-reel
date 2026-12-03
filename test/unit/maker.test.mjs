import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { execFileSync } from 'node:child_process'; import net from 'node:net';
import { makerEnv, apiProxy, sandboxed, ledgerOf, codeFaults, claudeSpawns, HARDENED } from '../../styles/stick-man/tools/run/maker.mjs';
import { clean, tmp, run, repo, noSandbox, ROOT, importIt } from './maker-fixture.mjs';

const TOKEN = /gh[opsu]_[A-Za-z0-9]{20,}|password=\S/;
const UNREACHED = /Could not resolve|Failed to connect|Couldn't connect|CONNECT tunnel failed|Operation not permitted|Connection refused|403|No route|nodename nor servname/i;
const CRED = "printf 'protocol=https\\nhost=github.com\\n\\n'";
const GH = (() => { try { return execFileSync('/usr/bin/which', ['gh'], { encoding: 'utf8' }).trim(); } catch { return '/opt/homebrew/bin/gh'; } })();
const HOME = os.homedir();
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
      const before = await run(sh, clean()), after = await run(sandboxed(sh, { root, port: P.port }), makerEnv(clean(), P.port));
      out.push({ name, before: through(before.status, before.out), after: through(after.status, after.out) });
    }
  } finally { await P.close(); }
  console.log(out.map(r => `${r.name}: before ${r.before ? 'GOT THROUGH' : 'stopped'}, after ${r.after ? 'GOT THROUGH' : 'stopped'}`).join('\n'));
  assert.deepEqual(out.filter(r => r.after).map(r => r.name), [], 'jailed');
  assert.ok(out.some(r => r.before), 'control: at least one bypass gets through as makers ran before');
});

test('only the maker\'s own process reaches Claude\'s API through the proxy: a process it starts (a nested claude, curl) is refused, and so is any other host (control: as the proxy ran before, the child gets through)', { skip: noSandbox, timeout: 90000 }, async (t) => {
  const { root } = repo(), api = 'https://api.anthropic.com/v1/models';
  const curl = ['/usr/bin/curl', '-sS', '-m', '10', '-o', '/dev/null', '-w', '%{http_code}'], nested = ['/bin/sh', '-c', `${curl.join(' ')} ${api}; exit $?`];
  const via = async (argv, owned) => { const P = await apiProxy();
    try { const r = await run(sandboxed(argv, { root, port: P.port }), makerEnv(clean(), P.port), pid => owned && P.only(pid)); return { ...r, refused: [...P.refused] }; } finally { await P.close(); } };
  const own = await via([...curl, api], true);
  if (own.status !== 0) return t.skip(`offline: ${own.out.trim()}`);
  assert.match(own.out, /^[1-5]\d\d$/, 'the maker itself reaches Claude\'s API');
  const child = await via(nested, true);
  assert.notEqual(child.status, 0, child.out); assert.ok(child.refused.some(r => /^api\.anthropic\.com:443 from pid \d+$/.test(r)), child.refused.join());
  assert.equal((await via(nested, false)).status, 0, 'control: unowned, the child got through');
  const gh = await via([...curl, 'https://github.com/'], true); assert.notEqual(gh.status, 0); assert.ok(gh.refused.includes('github.com:443'));
});

test('the jail reaches no local port but its proxy (control: unjailed it does)', { skip: noSandbox, timeout: 60000 }, async () => {
  const { root } = repo(), P = await apiProxy(), other = net.createServer(s => { s.on('error', () => {}); s.end('HTTP/1.1 200 OK\r\nContent-Length: 2\r\nConnection: close\r\n\r\nhi'); }).listen(0, '127.0.0.1');
  await new Promise(r => other.once('listening', r));
  const port = other.address().port, probes = [['/usr/bin/nc', '-z', '-w', '3', '127.0.0.1', String(port)], ['/usr/bin/curl', '-sS', '-m', '5', `http://127.0.0.1:${port}/`], ['/usr/bin/nc', '-z', '-w', '3', 'localhost', String(port)]];
  try {
    for (const p of probes) {
      assert.notEqual((await run(sandboxed(p, { root, port: P.port }), clean())).status, 0, `jailed: ${p.join(' ')}`);
      assert.equal((await run(p, clean())).status, 0, `control: ${p.join(' ')}`);
    }
    assert.equal((await run(sandboxed(['/usr/bin/nc', '-z', '-w', '3', '127.0.0.1', String(P.port)], { root, port: P.port }), clean())).status, 0, 'its proxy');
  } finally { other.close(); await P.close(); }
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

test('a jailed maker writes nothing in the home folder: no shell rc, git or claude settings, hooks, skills, CLAUDE.md, LaunchAgents, Desktop, nor the film\'s ledger (control: unjailed each write works)', { skip: noSandbox }, async () => {
  const { root } = repo(), film = tmp('film-'), id = `.maker-probe-${process.pid}`;
  const existing = ['.zshrc', '.gitconfig', '.claude.json', '.claude/settings.json', '.claude/CLAUDE.md'].map(f => path.join(HOME, f)).filter(f => fs.existsSync(f));
  const dirs = ['', '.claude', '.claude/hooks', '.claude/skills', '.claude/projects', 'Library/LaunchAgents', 'Desktop', '.config'].map(d => path.join(HOME, d)).filter(d => fs.existsSync(d));
  const append = f => ['/bin/sh', '-c', `: >> '${f}'`], create = f => ['/bin/sh', '-c', `: > '${f}'`], jail = { root, film };
  assert.ok(existing.length >= 3 && dirs.length >= 4, 'control: there are home files to try');
  for (const f of existing) {
    assert.notEqual((await run(sandboxed(append(f), jail), clean())).status, 0, f);
    assert.equal((await run(append(f), clean())).status, 0, `control: ${f}`);
  }
  for (const d of dirs) {
    const f = path.join(d, id);
    try { assert.notEqual((await run(sandboxed(create(f), jail), clean())).status, 0, f); assert.ok(!fs.existsSync(f), f);
      assert.equal((await run(create(f), clean())).status, 0, `control: ${f}`); } finally { fs.rmSync(f, { force: true }); }
  }
  assert.notEqual((await run(sandboxed(create(ledgerOf(film)), jail), clean())).status, 0, 'the ledger');
  assert.equal((await run(sandboxed(create(path.join(film, 'scratch.txt')), jail), clean())).status, 0, 'control: beside the ledger, in the temp dir');
  assert.equal((await run(create(ledgerOf(film)), clean())).status, 0, 'control: the ledger unjailed');
});

test('a jailed process writes no user preference through cfprefsd (review 3 F3; control: unjailed `defaults write` works)', { skip: noSandbox }, async () => {
  const { root } = repo(), domain = `com.makerprobe.p${process.pid}`, w = ['/usr/bin/defaults', 'write', domain, 'x', '1'];
  try {
    assert.notEqual((await run(sandboxed(w, { root }), clean())).status, 0, 'jailed');
    assert.notEqual((await run(sandboxed(['/usr/bin/defaults', 'write', '-g', `makerprobe${process.pid}`, '1'], { root }), clean())).status, 0, 'jailed, the global domain');
    assert.equal((await run(w, clean())).status, 0, 'control');
  } finally { await run(['/usr/bin/defaults', 'delete', domain], clean()); await run(['/usr/bin/defaults', 'delete', '-g', `makerprobe${process.pid}`], clean()); }
});

test('codeFaults finds every road out of the kit a module can take, and passes the kit files a prop maker edits (control)', async () => {
  const at = path.join(ROOT, 'styles/stick-man/kit/props/bulls/x.js');
  const BAD = {
    'a node import': "import fs from 'node:fs';", 'a package': "import cp from 'child_process';", 'an export from node': "export * from 'node:child_process';",
    'a relative path out of the kit': "import x from '../../../../../tools/run/git-env.mjs';", 'a non-js file': "import m from './m.json' with { type: 'json' };",
    'a dynamic import': "const m = await import('three');", 'import.meta': 'const u = import.meta.url;',
    'process': "process.getBuiltinModule('fs');", 'globalThis': 'globalThis.fetch;', 'fetch': "fetch('https://x');", 'eval': "eval('1');",
    'Function': "Function('return 1')();", 'Reflect': 'Reflect.get({}, "a");', '.constructor': '(() => 0).constructor;',
    'a constructor key escaped in a string': "(() => 0)['\\x63onstructor'];", 'a constructor by destructuring': 'const { constructor: F } = () => 0;',
    'a prototype': 'Object.getPrototypeOf(() => 0);', '__proto__': '({}).__proto__;', 'a stack frame': 'Error.prepareStackTrace = (e, s) => s;',
    'a shorthand process': 'const o = { process };', 'a template naming process': 'const s = `${1}process`;',
  };
  for (const [what, src] of Object.entries(BAD)) assert.notDeepEqual(await codeFaults(src, at), [], what);
  const kitFiles = ['bulls/index.js', 'bulls/tablecloth.js', 'bulls/capote.js', 'bulls/muleta.js', 'built.js', 'sizes.js', 'freeze/index.js'].map(f => path.join(ROOT, 'styles/stick-man/kit/props', f));
  for (const f of kitFiles) assert.deepEqual(await codeFaults(fs.readFileSync(f, 'utf8'), f), [], f);
  assert.deepEqual(await codeFaults('class A { constructor() { this.a = 1; } }\nexport const a = new A();', at), [], 'a class constructor is not a road');
});

test('a property name built at run time passes the scan, but a hardened import gets no Function from it (control: unhardened it runs code from a string)', async () => {
  const d = tmp('harden-'), marker = path.join(d, 'ran'), f = path.join(d, 'm.mjs');
  fs.writeFileSync(f, `const k = 'con' + 'struc' + 'tor', p = 'pro' + 'cess', g = 'getBuiltin' + 'Module';\nconst F = (() => 0)[k];\nF('return ' + p)()[g]('fs').writeFileSync(${JSON.stringify(marker)}, 'x');\n`);
  assert.deepEqual(await codeFaults(fs.readFileSync(f, 'utf8'), path.join(ROOT, 'styles/stick-man/kit/props/bulls/m.js')), [], 'the scan cannot see a name built at run time');
  assert.throws(() => importIt(f, HARDENED(clean()))); assert.ok(!fs.existsSync(marker), 'hardened: nothing ran');
  importIt(f); assert.ok(fs.existsSync(marker), 'control: unhardened, the string ran');
});

const NOT_MAKERS = ['styles/stick-man/tools/run/oneline.mjs', 'styles/stick-man/tools/run/oneline-crowd.mjs', 'styles/stick-man/tools/run/scriptjudge.mjs', 'styles/stick-man/tools/review/claude_headless.mjs'];
test('no file in the repository starts claude but runMaker() and the tool-less calls listed (control: the spawns of PR #288 and review 2 F6, in test/fixtures/maker)', () => {
  const files = execFileSync('git', ['-C', ROOT, 'ls-files', '*.mjs', '*.js', '*.cjs'], { encoding: 'utf8', env: clean() }).trim().split('\n').filter(f => !f.startsWith('test/fixtures/'));
  const found = {};
  for (const f of files) { const src = fs.readFileSync(path.join(ROOT, f), 'utf8'); if (!/claude/i.test(src)) continue;
    const L = claudeSpawns(src); if (L.length) found[f] = L.map(n => src.split('\n').slice(n - 1, n + 2).join(' ')); }
  assert.deepEqual(Object.keys(found).sort(), [...NOT_MAKERS].sort());
  for (const f of NOT_MAKERS) for (const call of found[f]) assert.match(call, /'--tools', ''/, f);
  const F = path.join(ROOT, 'test/fixtures/maker'), want = { 'review2-f6.txt': [1], 'pr288.txt': [2], 'by-name.txt': [2], 'by-string.txt': [1] };
  for (const [f, lines] of Object.entries(want)) assert.deepEqual(claudeSpawns(fs.readFileSync(path.join(F, f), 'utf8')), lines, f);
});
