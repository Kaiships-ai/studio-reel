import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { JAIL, runMaker } from '../../styles/stick-man/tools/run/maker.mjs';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const clean = () => Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
export const tmp = p => fs.mkdtempSync(path.join(os.tmpdir(), p));
export const run = (argv, env, onSpawn = () => {}) => new Promise(res => { let out = '';
  const c = spawn(argv[0], argv.slice(1), { env, stdio: ['ignore', 'pipe', 'pipe'] }); onSpawn(c.pid);
  c.stdout.on('data', d => { out += d; }); c.stderr.on('data', d => { out += d; }); c.on('close', status => res({ status, out })); });
export const noSandbox = !JAIL && 'no sandbox-exec here (the maker refuses to start on such a machine: see the no-sandbox test)';

export function repo() {
  const d = tmp('maker-repo-'), wt = `${d}-wt`, env = clean(), g = (...a) => execFileSync('git', ['-C', d, ...a], { env, stdio: 'ignore' });
  g('init', '-q'); g('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'x');
  g('remote', 'add', 'origin', 'https://github.com/o/r.git'); g('worktree', 'add', '-q', wt);
  return { root: fs.realpathSync(d), other: fs.realpathSync(wt) };
}

export function fakeClaude(mode = 'ok', usd = 1, before = '') {
  const d = tmp('fake-maker-'), bin = path.join(d, 'claude'), calls = path.join(d, 'calls'), pid = path.join(d, 'pid');
  const end = mode === 'exit1' ? 'echo "rate limited" >&2; exit 1' : mode === 'sleep' ? 'sleep 30' : mode === 'nocost' ? `echo '{"is_error":false}'` : `echo '{"total_cost_usd":${usd},"usage":{"input_tokens":10,"output_tokens":5}}'`;
  fs.writeFileSync(bin, `#!/bin/sh\necho $$ > ${pid}\necho "$@" >> ${calls}\n${before}\n${end}\n`, { mode: 0o755 });
  return { bin, calls: () => (fs.existsSync(calls) ? fs.readFileSync(calls, 'utf8').trim().split('\n') : []),
    stop: () => { try { process.kill(+fs.readFileSync(pid, 'utf8'), 'SIGKILL'); } catch {} } };
}
export const open = argv => argv;

export const importIt = (f, env = clean()) => execFileSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(f)});`], { cwd: ROOT, env, stdio: 'ignore' });

export function kitRepo() {
  const { root } = repo(), K = path.join(root, 'styles/stick-man/kit/props'), g = path.join(K, 'bulls'), r = f => path.relative(root, f);
  fs.mkdirSync(g, { recursive: true });
  const index = path.join(g, 'index.js'), built = path.join(K, 'built.js'), own = path.join(g, 'cape.js');
  fs.writeFileSync(index, "export const BULLS = {\n  'bulls/gate': { size: [1, 1, 1] },\n};\n"); fs.writeFileSync(built, "import { BULLS } from './bulls/index.js';\nexport const BUILT = { ...BULLS };\n");
  fs.writeFileSync(path.join(root, 'README.md'), 'r\n');
  const bytes = () => Object.fromEntries(['README.md', r(index), r(built), r(own), r(path.join(g, 'package.json'))].map(f => [f, fs.existsSync(path.join(root, f)) ? fs.readFileSync(path.join(root, f), 'utf8') : null]));
  return { root, g, index, built, own, rel: r, bytes, take: { own: [own], grow: [index, built] } };
}
export const sh = s => `'${s.replace(/'/g, `'\\''`)}'`;
export const writes = (K, files) => Object.entries(files).map(([f, src]) => `mkdir -p "$(dirname ${sh(K.rel(f))})" && printf '%s' ${sh(src)} > ${sh(K.rel(f))}`).join('\n');
export const CAPE = "export const cape = g => g;\n";
export const GOOD = K => ({ [K.own]: CAPE, [K.index]: fs.readFileSync(K.index, 'utf8').replace('};', "  'bulls/cape': { size: [1, 0.2, 1.1] },\n};"), [K.built]: fs.readFileSync(K.built, 'utf8') + "import { cape } from './bulls/cape.js';\n" });
export const make = (K, files, o = {}) => runMaker({ film: tmp('film-'), brief: `/make-prop ${Math.random()}`, cap: 1, claude: fakeClaude('ok', 0.1, writes(K, files)).bin, root: K.root, take: K.take, jail: open, ...o });

export function realKit() {
  const K = kitRepo(), P = path.join(ROOT, 'styles/stick-man/kit/props'), props = path.dirname(K.g);
  fs.copyFileSync(path.join(P, 'bulls/index.js'), K.index); fs.copyFileSync(path.join(P, 'sizes.js'), path.join(props, 'sizes.js'));
  fs.mkdirSync(path.join(props, 'craft'));
  fs.writeFileSync(path.join(props, 'craft/index.js'), 'export const settle = g => g;\nexport const INK = { c: 1 };\n');
  for (const f of ['tablecloth', 'capote', 'muleta']) fs.writeFileSync(path.join(K.g, `${f}.js`), `import { INK } from '../craft/index.js';\nexport const ${f} = g => g.children.push(['${f}', INK.c]);\n`);
  fs.writeFileSync(K.built, "import { BULLS } from './bulls/index.js';\nexport const BUILT = { ...BULLS };\nexport function builtGroup(name) { const g = { children: [] }; BUILT[name].make({ g }); return g; }\n");
  const sizes = path.join(props, 'sizes.js');
  return { ...K, sizes, take: { own: [K.own], grow: [K.index, K.built, sizes], built: K.built } };
}
export const sub = (s, from, to) => { assert.ok(s.includes(from), from); return s.replace(from, to); };
export const edit = (f, from, to) => sub(fs.readFileSync(f, 'utf8'), from, to);
export const ALIAS = "const b = BULLS, k = ['bulls', 'tablecloth'].join('/');\n";
const IMPORT = "import { muleta } from './muleta.js';";
export const NEWPROP = K => ({ [K.own]: CAPE, [K.index]: `${sub(fs.readFileSync(K.index, 'utf8'), IMPORT, `${IMPORT}\nimport { cape } from './cape.js';`)}BULLS['bulls/cape'] = { size: [1, 0.2, 1.1], make: make(cape) };\n` });
export const snapshot = K => Object.fromEntries([K.index, K.built, K.sizes, K.own].map(f => [f, fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null]));
