// tools/run/preflight.mjs: what must hold on this machine before a push or a Mac Pro job. .githooks/pre-push runs it first,
// tools/run/pro.mjs job runs it with --pro before it takes the machine.
//   node tools/run/preflight.mjs [--pro]      exit 1 with one ✗ and one fix line per problem
// Every run: core.hooksPath is the relative .githooks (a Pro job may leave it unset) (an absolute one runs another checkout's old hook), this is not Kai's
// main checkout, and node_modules / .pixi do not dangle. --pro adds: node_modules and .pixi do not come from the main checkout
// (ssh cannot read ~/Desktop on the Pro), and the Chromium headless shell build playwright-core pins is installed.
// On the Air .pixi may still link into the main checkout: it is the only pixi env there.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
export const mainCheckout = () => process.env.STUDIO_MAIN_CHECKOUT || join(homedir(), 'Desktop/kaiships/studio-reel');
const real = p => { try { return realpathSync(p); } catch { return null; } };

export function browserDir() {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) return process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (process.platform === 'darwin') return join(homedir(), 'Library/Caches/ms-playwright');
  if (process.platform === 'win32') return join(process.env.LOCALAPPDATA || homedir(), 'ms-playwright');
  return join(homedir(), '.cache/ms-playwright');
}

/** What the checks look at, read from this checkout. */
export function facts(root = ROOT) {
  const hooks = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: root, encoding: 'utf8' }).stdout.trim();
  const link = name => { const p = join(root, name); let st; try { st = lstatSync(p); } catch { return { name, kind: 'missing' }; }
    return st.isSymbolicLink() ? { name, kind: 'link', to: real(p) } : { name, kind: 'dir', to: real(p) }; };
  let rev = null; try { rev = JSON.parse(readFileSync(join(root, 'node_modules/playwright-core/browsers.json'), 'utf8')).browsers.find(b => b.name === 'chromium-headless-shell')?.revision ?? null; } catch {}
  const shell = rev && join(browserDir(), `chromium_headless_shell-${rev}`);
  return { root: real(root), hooks, links: [link('node_modules'), link('.pixi')], browser: { rev, dir: shell, ok: !!shell && existsSync(shell) }, main: real(mainCheckout()) || mainCheckout() };
}

/** Pure: the problems in these facts, as { id, what, fix }. */
export function problems(f, { pro = false } = {}) {
  const out = [], inMain = p => !!p && (p === f.main || p.startsWith(f.main + sep));
  if (f.hooks ? isAbsolute(f.hooks) || f.hooks.replace(/\/$/, '') !== '.githooks' : !pro)   // a Pro job's clone never pushes: unset is fine there
    out.push({ id: 'hooks', what: f.hooks ? `core.hooksPath is ${f.hooks}: every worktree would run that folder's hook, not its own` : 'core.hooksPath is not set: the pre-push checks never run', fix: 'git config core.hooksPath .githooks (and git config --global --unset core.hooksPath if it is set there)' });
  if (inMain(f.root)) out.push({ id: 'main', what: `this is Kai's main checkout (${f.main}): never build or run here`, fix: 'git worktree add <new folder> origin/main, and work there' });
  for (const l of f.links) {
    if (l.kind === 'link' && !l.to) out.push({ id: l.name, what: `${l.name} is a link to a folder that is gone`, fix: `rm ${l.name} and link it from a live worktree` });
    else if (pro && inMain(l.to)) out.push({ id: l.name, what: `${l.name} comes from the main checkout (${l.to}): ssh on the Pro cannot read ~/Desktop`, fix: l.name === '.pixi' ? 'pixi install in this worktree (pixi from https://pixi.sh), or no .pixi for a node-only job' : 'link the Pro clone\'s: ln -s ~/stick-sync/c2/node_modules node_modules' });
  }
  if (pro && !f.browser.ok) out.push({ id: 'browser', what: f.browser.rev ? `the Chromium build ${f.browser.rev} is not in ${f.browser.dir}` : 'playwright-core is not installed', fix: 'node node_modules/playwright-core/cli.js install chromium-headless-shell' });
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const pro = process.argv.includes('--pro'), ps = problems(facts(), { pro });
  for (const p of ps) console.error(`✗ preflight ${p.id}: ${p.what}\n  fix: ${p.fix}`);
  if (!ps.length) console.log(`preflight: ready${pro ? ' for a Pro job' : ''}`);
  process.exitCode = ps.length ? 1 : 0;
}
