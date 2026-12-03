// tools/run/preflight.mjs: what must hold on this machine before a push or a Mac Pro job. .githooks/pre-push runs it first,
// --pro is for a job worktree on the Mac Pro (a slot of tools/run/projob.mjs).
// .claude/skills/verify/journeys.mjs runs it before it takes the machine.
//   node tools/run/preflight.mjs [--pro [--ffmpeg]]      exit 1 with one ✗ and one fix line per problem
// Every run: core.hooksPath resolves to this checkout's own .githooks (a Pro job worktree may leave it unset, with or without --pro) (an absolute one runs another checkout's old hook), this is not Kai's
// main checkout, and node_modules / .pixi do not dangle. --pro adds: the Pro's one stable checkout ~/studio-reel-pro is there (PRO_CHECKOUT
// moves it), this is a job worktree of it under ~/studio-reel-pro-jobs (PRO_WORKTREES), its node_modules is its own install or the stable checkout's and holds
// every package at the version package-lock.json pins, .pixi does not come from the main checkout (ssh cannot read ~/Desktop on the Pro) unless it is the stable checkout's own .pixi, and
// the Chromium headless shell build playwright-core pins is installed. --ffmpeg (a job that runs ffmpeg or ffprobe) adds: ffmpeg is in .pixi.
// On the Air .pixi may still link into the main checkout: it is the only pixi env there.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { arch, homedir } from 'node:os';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { derive } from '../../kit/env.mjs';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '../..');
export const mainCheckout = () => process.env.STUDIO_MAIN_CHECKOUT || join(homedir(), 'Desktop/kaiships/studio-reel');
export const proCheckout = () => process.env.PRO_CHECKOUT || join(homedir(), 'studio-reel-pro');
export const proWorktrees = () => process.env.PRO_WORKTREES || join(homedir(), 'studio-reel-pro-jobs');
export const PRO_HOST = 'hermes-mac';   // the Mac Pro (paired Orca env mac-pro): the one machine pixel baselines are captured on
/** The checks journeys.mjs runs on a machine named <host>: the Pro's too on the Pro. */
export const journeyChecks = host => ({ pro: String(host).startsWith(PRO_HOST) });
const real = p => { try { return realpathSync(p); } catch { return null; } };
const json = f => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };

/** The top-level packages package-lock.json pins (not dev, optional, devOptional or link entries: npm ci --omit=dev skips those) that node_modules does not hold at that version, as 'name want (have)'. */
export function depsOff(root) {
  const lock = json(join(root, 'package-lock.json'));
  if (!lock) return ['package-lock.json (unreadable)'];
  return Object.entries(lock.packages || {}).filter(([k, v]) => /^node_modules\/(@[^/]+\/)?[^/]+$/.test(k) && !v.dev && !v.optional && !v.devOptional && !v.link)
    .map(([k, v]) => [k.slice(13), v.version, json(join(root, k, 'package.json'))?.version]).filter(([, want, have]) => want !== have)
    .map(([name, want, have]) => `${name} ${want} (${have || 'missing'})`);
}

export function browserDir() {
  if (process.env.PLAYWRIGHT_BROWSERS_PATH) return process.env.PLAYWRIGHT_BROWSERS_PATH;
  if (process.platform === 'darwin') return join(homedir(), 'Library/Caches/ms-playwright');
  if (process.platform === 'win32') return join(process.env.LOCALAPPDATA || homedir(), 'ms-playwright');
  return join(homedir(), '.cache/ms-playwright');
}

/** What the checks look at, read from this checkout. */
export function facts(root = ROOT) {
  // root's own config: a git hook runs with GIT_DIR (and GIT_WORK_TREE) set to the pushing repo, which would win over cwd
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !['GIT_DIR', 'GIT_WORK_TREE', 'GIT_COMMON_DIR', 'GIT_INDEX_FILE', 'GIT_PREFIX'].includes(k)));
  const hooks = spawnSync('git', ['config', '--get', 'core.hooksPath'], { cwd: root, encoding: 'utf8', env }).stdout.trim();
  const link = name => { const p = join(root, name); let st; try { st = lstatSync(p); } catch { return { name, kind: 'missing' }; }
    return st.isSymbolicLink() ? { name, kind: 'link', to: real(p) } : { name, kind: 'dir', to: real(p) }; };
  let rev = null; try { rev = JSON.parse(readFileSync(join(root, 'node_modules/playwright-core/browsers.json'), 'utf8')).browsers.find(b => b.name === 'chromium-headless-shell')?.revision ?? null; } catch {}
  const shell = rev && join(browserDir(), `chromium_headless_shell-${rev}`);
  const checkout = proCheckout();
  return { root: real(root), hooks, hooksTo: hooks ? real(resolve(root, hooks)) : null, links: [link('node_modules'), link('.pixi')], browser: { rev, dir: shell, ok: !!shell && existsSync(shell) }, main: real(mainCheckout()) || mainCheckout(),
    pro: { checkout, real: real(checkout), ok: existsSync(join(checkout, '.git')), modules: real(join(checkout, 'node_modules')), worktrees: real(proWorktrees()) || proWorktrees(), depsOff: depsOff(root), noModel: ['kokoro-v1.0.onnx', 'voices-v1.0.bin'].filter(m => !existsSync(join(checkout, 'core/tts', m))) },
    ffmpeg: !!derive({ os: process.platform, arch: arch(), root, cores: 1, exists: existsSync }).tools?.ffmpeg };
}

/** Pure: the problems in these facts, as { id, what, fix }. */
export function problems(f, { pro = false, ffmpeg = false } = {}) {
  const under = base => p => !!p && (p === base || p.startsWith(base + sep)), inMain = under(f.main), stable = under(f.pro.real || f.pro.checkout), out = [];
  if (f.hooks ? (f.hooksTo || resolve(f.root || '.', f.hooks)) !== join(f.root || '.', '.githooks') : !(pro || under(f.pro.worktrees)(f.root)))   // a Pro job worktree never pushes: unset is fine there
    out.push({ id: 'hooks', what: f.hooks ? `core.hooksPath is ${f.hooks}: every worktree would run that folder's hook, not its own` : 'core.hooksPath is not set: the pre-push checks never run', fix: 'git config core.hooksPath .githooks (and git config --global --unset core.hooksPath if it is set there)' });
  if (inMain(f.root)) out.push({ id: 'main', what: `this is Kai's main checkout (${f.main}): never build or run here`, fix: 'git worktree add <new folder> origin/main, and work there' });
  for (const l of f.links) {
    if (l.kind === 'link' && !l.to) out.push({ id: l.name, what: `${l.name} is a link to a folder that is gone`, fix: `rm ${l.name} and link it from a live worktree` });
    else if (pro && l.name === 'node_modules') { if (l.kind !== 'dir' && l.to !== f.pro.modules) out.push({ id: l.name, what: `node_modules is ${l.to || 'missing'}, not the stable checkout's ${f.pro.modules || `${f.pro.checkout}/node_modules (missing)`}`, fix: `rm -f node_modules && npm ci --omit=dev (in this job worktree)` }); }   // its own install, or the stable checkout's; on the Pro the old main checkout path is a link to the stable checkout
    else if (pro && inMain(l.to) && !(l.name === '.pixi' && stable(l.to))) out.push({ id: l.name, what: `${l.name} comes from the main checkout (${l.to}): ssh on the Pro cannot read ~/Desktop`, fix: `rm -f ${l.name} && ln -s ${f.pro.checkout}/.pixi .pixi (the stable checkout's env), or no .pixi for a node-only job` });   // on the Pro the main checkout path resolves to the stable checkout, whose .pixi is the Pro's env
  }
  if (pro && !f.pro.ok) out.push({ id: 'checkout', what: `the Pro's stable checkout ${f.pro.checkout} is not a git checkout`, fix: 'it is the one clone every Pro job is a worktree of: restore it, never a fresh clone' });
  if (pro && !under(f.pro.worktrees)(f.root)) out.push({ id: 'worktree', what: `${f.root} is not a job worktree under ${f.pro.worktrees}`, fix: 'make a worktree of the head under ~/studio-reel-pro-jobs from ~/studio-reel-pro: never ~/Desktop or ~/stick-sync' });
  if (pro && f.pro.depsOff.length) out.push({ id: 'deps', what: `node_modules does not hold what package-lock.json pins: ${f.pro.depsOff.slice(0, 4).join(', ')}${f.pro.depsOff.length > 4 ? ` (+${f.pro.depsOff.length - 4})` : ''}`, fix: 'in this job worktree: rm -f node_modules && npm ci --omit=dev; never install in or check out ~/studio-reel-pro, other jobs use it' });
  if (pro && ffmpeg && !f.ffmpeg) out.push({ id: 'ffmpeg', what: 'this job runs ffmpeg, which comes only from .pixi (kit/env.mjs), and there is no ffmpeg in .pixi here', fix: `ln -s ${f.pro.checkout}/.pixi .pixi (in this job worktree)` });
  if (pro && f.pro.noModel?.length) out.push({ id: 'kokoro', what: `the stable checkout has no ${f.pro.noModel.join(', ')} in core/tts: a job's offline voice will fail`, fix: `put the Kokoro model files in ${f.pro.checkout}/core/tts` });
  if (pro && !f.browser.ok) out.push({ id: 'browser', what: f.browser.rev ? `the Chromium build ${f.browser.rev} is not in ${f.browser.dir}` : 'playwright-core is not installed', fix: 'node node_modules/playwright-core/cli.js install chromium-headless-shell' });
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const pro = process.argv.includes('--pro'), ps = problems(facts(), { pro, ffmpeg: process.argv.includes('--ffmpeg') });
  for (const p of ps) console.error(`✗ preflight ${p.id}: ${p.what}\n  fix: ${p.fix}`);
  if (!ps.length) console.log(`preflight: ready${pro ? ' for a Pro job' : ''}`);
  process.exitCode = ps.length ? 1 : 0;
}
