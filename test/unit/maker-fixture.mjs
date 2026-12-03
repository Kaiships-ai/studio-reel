import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { JAIL } from '../../styles/stick-man/tools/run/maker.mjs';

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
