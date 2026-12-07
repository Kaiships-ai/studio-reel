// tools/run/preflight.mjs, run first by .githooks/pre-push and by journeys.mjs (C1/C2 faults F9 an absolute
// core.hooksPath ran a 6-day-old hook for 8 minutes, F5 the Pro lost its Playwright browser, F16 Pro jobs read Kai's main checkout).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { depsOff, facts, journeyChecks, problems } from '../../tools/run/preflight.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
const clean = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const cli = (hooks, args = []) => spawnSync(process.execPath, ['tools/run/preflight.mjs', ...args], { cwd: ROOT, encoding: 'utf8',
  env: { ...clean, STUDIO_MAIN_CHECKOUT: '/nonexistent/main', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: hooks } });
const ok = { root: '/u/studio-reel-pro-jobs/c3', hooks: '.githooks', main: '/u/Desktop/kaiships/studio-reel', links: [{ name: 'node_modules', kind: 'link', to: '/u/studio-reel-pro/node_modules' }, { name: '.pixi', kind: 'missing' }], browser: { rev: '1243', dir: '/c/chromium_headless_shell-1243', ok: true },
  pro: { checkout: '/u/studio-reel-pro', ok: true, modules: '/u/studio-reel-pro/node_modules', worktrees: '/u/studio-reel-pro-jobs', depsOff: [], noModel: [] }, ffmpeg: true };
const ids = (f, o) => problems({ ...ok, ...f }, o).map(p => p.id);

test('a Pro job needs the Kokoro model files in the stable checkout; a non-Pro run does not', () => {
  const f = { pro: { ...ok.pro, noModel: ['voices-v1.0.bin'] } };
  assert.deepEqual(ids(f, { pro: true }), ['kokoro']);
  assert.deepEqual(ids(f), []);
});

test('the relative .githooks passes the CLI; control: the absolute path of F9 fails it', () => {
  const good = cli('.githooks');
  assert.equal(good.status, 0, good.stderr);
  const bad = cli('/Users/kienbeovl/Desktop/kaiships/studio-reel/.githooks');
  assert.equal(bad.status, 1);
  assert.match(bad.stderr, /✗ preflight hooks: core.hooksPath is \/Users\/kienbeovl\/Desktop\/kaiships\/studio-reel\/.githooks/);
  assert.match(bad.stderr, /fix: git config core.hooksPath .githooks/);
});

// The hook itself, in a temp repo holding the hook, preflight and a stub test tier and look check that record the GIT_* they got
test('the pre-push hook under git -c core.hooksPath=/abs fails preflight; control: without it the tests run with no GIT_*', () => {
  const box = mkdtempSync(join(tmpdir(), 'hook-')), seen = join(box, 'seen.json'), seenLook = join(box, 'seen-look.json');
  try {
    for (const f of ['.githooks/pre-push', 'tools/run/preflight.mjs', 'tools/run/git-env.mjs', 'kit/env.mjs']) { mkdirSync(dirname(join(box, f)), { recursive: true }); copyFileSync(join(ROOT, f), join(box, f)); }
    mkdirSync(join(box, 'test'));
    const stub = f => `import { writeFileSync } from 'node:fs'; writeFileSync(${JSON.stringify(f)}, JSON.stringify(Object.keys(process.env).filter(k => k.startsWith('GIT_'))));`;
    writeFileSync(join(box, 'test/tier.mjs'), stub(seen)); writeFileSync(join(box, 'test/look-check.mjs'), stub(seenLook));
    for (const f of ['styles/stick-man/tools/gates/ledger.mjs', 'tools/lint/run.mjs', 'release/build.mjs', 'tools/typecheck/run.mjs', '.claude/skills/verify/check-coverage.mjs']) { mkdirSync(dirname(join(box, f)), { recursive: true }); writeFileSync(join(box, f), ''); }
    spawnSync('git', ['init', '-q'], { cwd: box, env: clean }); spawnSync('git', ['config', 'core.hooksPath', '.githooks'], { cwd: box, env: clean });
    const push = cfg => spawnSync(process.execPath, ['.githooks/pre-push'], { cwd: box, encoding: 'utf8', input: `refs/heads/x ${'1'.repeat(40)} refs/heads/x ${'0'.repeat(40)}\n`,
      env: { ...clean, STUDIO_MAIN_CHECKOUT: '/nonexistent/main', GIT_DIR: join(box, '.git'), GIT_CONFIG_PARAMETERS: cfg } });
    const bad = push("'core.hooksPath'='/Users/kienbeovl/Desktop/kaiships/studio-reel/.githooks'");
    assert.equal(bad.status, 1, bad.stdout + bad.stderr);
    assert.match(bad.stdout, /✗ preflight/);
    assert.match(bad.stderr, /✗ preflight hooks: core.hooksPath is \/Users\/kienbeovl\/Desktop/);
    assert.ok(!existsSync(seen) && !existsSync(seenLook), 'the push stopped before the tests');
    const ok = push("'user.name'='t'");
    assert.match(ok.stdout, /^(?:(?!✓)[^\n]*\n)*✓ preflight/, ok.stdout + ok.stderr); assert.match(ok.stdout, /✓ look golden/); assert.match(ok.stdout, /✓ unit tests/);
    assert.deepEqual(JSON.parse(readFileSync(seenLook, 'utf8')), [], 'the look check got neither GIT_DIR nor the push\'s git -c config');
    assert.deepEqual(JSON.parse(readFileSync(seen, 'utf8')), [], 'the test step got neither GIT_DIR nor the push\'s git -c config');
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('a clean checkout passes; an unset hooksPath or another relative folder fails', () => {
  assert.deepEqual(ids({}), []);
  assert.deepEqual(ids({ hooks: '', root: '/u/wt' }), ['hooks']);
  assert.deepEqual(ids({ hooks: '../other/.githooks' }), ['hooks']);
  assert.deepEqual(ids({ hooks: '' }, { pro: true }), [], 'a Pro clone that never pushes');
  assert.deepEqual(ids({ hooks: '' }), [], 'journeys (no --pro) in a Pro job worktree, which never pushes');
  assert.deepEqual(ids({ hooks: '', root: '/u/elsewhere/wt' }), ['hooks']);
  assert.deepEqual(ids({ hooks: '/abs/.githooks' }, { pro: true }), ['hooks']);
  assert.deepEqual(ids({ hooks: './.githooks' }), [], 'the same folder, spelled ./');
  assert.deepEqual(ids({ hooks: `${ok.root}/.githooks` }), [], "an absolute path to this checkout's own .githooks");
});

test('control: running in the main checkout fails, on push and on the Pro', () => {
  assert.deepEqual(ids({ root: ok.main }), ['main']);
  assert.deepEqual(ids({ root: `${ok.main}/films` }, { pro: true }), ['main', 'worktree']);
  assert.deepEqual(ids({ root: `${ok.main}-wt` }), [], 'a sibling folder with the same prefix is not the checkout');
});

test('control: node_modules and .pixi from the main checkout fail a Pro job (F16); a push only refuses a dangling link', () => {
  const fromMain = { links: [{ name: 'node_modules', kind: 'link', to: `${ok.main}/node_modules` }, { name: '.pixi', kind: 'link', to: `${ok.main}/.pixi` }] };
  assert.deepEqual(ids(fromMain, { pro: true }), ['node_modules', '.pixi']);
  assert.deepEqual(ids(fromMain), []);
  assert.deepEqual(ids({ links: [{ name: 'node_modules', kind: 'link', to: null }] }), ['node_modules']);
});

test('control: a Pro job runs only in a worktree of the stable checkout, on its node_modules at the pinned versions', () => {
  assert.deepEqual(ids({}, { pro: true }), []);
  assert.deepEqual(ids({ root: '/u/stick-sync/verify-219', links: [{ name: 'node_modules', kind: 'link', to: '/u/stick-sync/c2/node_modules' }, ok.links[1]] }, { pro: true }), ['node_modules', 'worktree']);
  assert.deepEqual(ids({ links: [{ name: 'node_modules', kind: 'dir', to: '/u/studio-reel-pro-jobs/c3/node_modules' }, ok.links[1]] }, { pro: true }), [], 'a fresh npm install per job');
  assert.deepEqual(ids({ main: ok.pro.checkout }, { pro: true }), [], 'on the Pro the main checkout path resolves to ~/studio-reel-pro, the stable checkout');
  assert.deepEqual(ids({ pro: { ...ok.pro, ok: false } }, { pro: true }), ['checkout']);
  const deps = problems({ ...ok, pro: { ...ok.pro, depsOff: ['three 0.170.0 (missing)'] } }, { pro: true });
  assert.deepEqual(deps.map(p => p.id), ['deps']);
  assert.match(deps[0].fix, /npm ci/); assert.doesNotMatch(deps[0].fix, /cd \/u\/studio-reel-pro |git checkout/, 'the fix never touches the stable checkout');
  assert.deepEqual(ids({ root: '/w/retro', pro: { ...ok.pro, ok: false } }), [], 'a push does not need the Pro');
});

test('control: a job that runs ffmpeg names the missing pixi; a node-only job does not', () => {
  const p = problems({ ...ok, ffmpeg: false }, { pro: true, ffmpeg: true });
  assert.deepEqual(p.map(x => x.id), ['ffmpeg']); assert.match(p[0].fix, /ln -s \/u\/studio-reel-pro\/.pixi .pixi/);
  assert.deepEqual(ids({ ffmpeg: false }, { pro: true }), []);
});

test('control: journeys.mjs stops on an absolute core.hooksPath before it takes the machine (an old hook has no preflight)', () => {
  const r = spawnSync(process.execPath, ['.claude/skills/verify/journeys.mjs', 'preflight-control', '--only=none'], { cwd: ROOT, encoding: 'utf8', timeout: 20000,
    env: { ...clean, STUDIO_MAIN_CHECKOUT: '/nonexistent/main', GIT_CONFIG_COUNT: '1', GIT_CONFIG_KEY_0: 'core.hooksPath', GIT_CONFIG_VALUE_0: '/Users/kienbeovl/Desktop/kaiships/studio-reel/.githooks' } });
  assert.equal(r.status, 2, r.stderr); assert.match(r.stderr, /✗ preflight hooks: core.hooksPath is \/Users/);
});

test('control: a Pro job without the pinned Chromium build fails (F5); a push does not need it', () => {
  assert.deepEqual(ids({ browser: { ...ok.browser, ok: false } }, { pro: true }), ['browser']);
  assert.deepEqual(ids({ browser: { ...ok.browser, ok: false } }), []);
});

test('facts read a real link and the browser folder PLAYWRIGHT_BROWSERS_PATH names', () => {
  const box = mkdtempSync(join(tmpdir(), 'preflight-'));
  try {
    mkdirSync(join(box, 'repo')); mkdirSync(join(box, 'elsewhere')); symlinkSync(join(box, 'elsewhere'), join(box, 'repo/node_modules')); symlinkSync(join(box, 'gone'), join(box, 'repo/.pixi'));
    const f = facts(join(box, 'repo'));
    assert.equal(f.links[0].kind, 'link'); assert.ok(f.links[0].to.endsWith('elsewhere'));
    assert.equal(f.links[1].to, null);
    assert.deepEqual(problems(f).map(p => p.id).filter(i => i !== 'hooks'), ['.pixi']);
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('control: depsOff checks only what npm ci --omit=dev installs: dev, optional, devOptional and link entries are left out', () => {
  const d = mkdtempSync(join(tmpdir(), 'depsoff-'));
  try {
    const pkgs = { 'node_modules/kept': { version: '1.0.0' }, 'node_modules/a': { version: '1.0.0', dev: true }, 'node_modules/b': { version: '1.0.0', optional: true },
      'node_modules/c': { version: '1.0.0', devOptional: true }, 'node_modules/d': { resolved: 'tools/d', link: true } };
    writeFileSync(join(d, 'package-lock.json'), JSON.stringify({ packages: pkgs }));
    assert.deepEqual(depsOff(d), ['kept 1.0.0 (missing)']);
  } finally { rmSync(d, { recursive: true, force: true }); }
});

test('a Pro job may link .pixi to the stable checkout (its ffmpeg); control: a link into the Air main checkout still fails', () => {
  const pixi = to => ({ links: [ok.links[0], { name: '.pixi', kind: 'link', to }] });
  assert.deepEqual(ids({ main: ok.pro.checkout, ...pixi('/u/studio-reel-pro/.pixi') }, { pro: true, ffmpeg: true }), [], 'on the Pro the main path resolves to the stable checkout');
  assert.deepEqual(ids(pixi('/u/studio-reel-pro/.pixi'), { pro: true }), []);
  assert.deepEqual(ids(pixi(`${ok.main}/.pixi`), { pro: true }), ['.pixi']);
});

test("a hooksPath that reaches this checkout's .githooks through a link passes; control: a link to another checkout fails", () => {
  const box = mkdtempSync(join(tmpdir(), 'preflight-hooks-'));
  try {
    mkdirSync(join(box, 'repo/.githooks'), { recursive: true }); mkdirSync(join(box, 'other/.githooks'), { recursive: true });
    spawnSync('git', ['init', '-q'], { cwd: join(box, 'repo'), env: clean });
    symlinkSync(join(box, 'repo/.githooks'), join(box, 'repo/hooks-link')); symlinkSync(join(box, 'other/.githooks'), join(box, 'repo/other-link'));
    const run = h => { spawnSync('git', ['config', 'core.hooksPath', h], { cwd: join(box, 'repo'), env: clean }); return problems(facts(join(box, 'repo'))).map(p => p.id).includes('hooks'); };
    assert.equal(run('hooks-link'), false);
    assert.equal(run(join(box, 'repo/hooks-link')), false);
    assert.equal(run('other-link'), true);
  } finally { rmSync(box, { recursive: true, force: true }); }
});

test('journeys.mjs runs the Pro job checks on the Pro host only; control: a Pro run outside a job worktree fails', () => {
  assert.deepEqual(journeyChecks('hermes-mac.local'), { pro: true }); assert.deepEqual(journeyChecks('kais-air'), { pro: false });
  assert.deepEqual(ids({ root: '/u/stick-sync/v' }, journeyChecks('hermes-mac.local')), ['worktree']);
  assert.match(readFileSync(join(ROOT, '.claude/skills/verify/journeys.mjs'), 'utf8'), /problems\(facts\(\), journeyChecks\(hostname\(\)\)\)/);
});
