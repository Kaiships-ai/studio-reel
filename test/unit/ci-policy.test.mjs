// Actions minutes are a monthly budget on a private repo (macOS x10, Windows x2). Kai: "not every PR runs the
// install tests". These checks fail when a workflow change would spend minutes on every PR again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { TIERS, builtStyles, ciFps, fullEpisode, smokeStyles, tierNeeded, zipEntries } from '../../release/install-needed.mjs';
import { classify, parseManifest, tierFiles, zip } from '../../release/build.mjs';

const WF = join(ROOT, '.github', 'workflows');
const read = f => readFileSync(join(WF, f), 'utf8');
const section = (y, key) => (y.match(new RegExp(`^  ${key}:\\n((?:    .*\\n|\\s*\\n)*)`, 'm')) || [])[1] || '';

test('install.yml: no paths filter (`changes` is required), no branch pushes, five machines only when FULL', () => {
  const y = read('install.yml');
  assert.doesNotMatch(section(y, 'pull_request'), /paths(-ignore)?:/, 'install.yml pull_request must have no paths filter: the required check `changes` would never report on a PR that touches none of them');
  assert.match(y, /^  changes:\n/m, 'install.yml keeps the `changes` job that main requires');
  const jobs = y.slice(y.indexOf('\njobs:')).split(/\n  (?=[\w-]+:\n)/).slice(1).map(b => b.split(':')[0]);
  for (const j of jobs.filter(j => j !== 'changes')) assert.match(y, new RegExp(`\\n  ${j}:\\n    needs: \\[changes\\]`), `install.yml job ${j} must wait on \`changes\` (only that job runs on every PR)`);
  assert.match(y, /clean-install:\n    needs: \[changes\]\n    if: needs\.changes\.outputs\.run == 'true'/, 'install legs run only when `changes` decides so');
  assert.doesNotMatch(section(y, 'push'), /branches:/, 'install.yml must not run on branch pushes (tags only)');
  assert.match(y, /cancel-in-progress: true/);
  for (const line of y.split('\n').filter(l => /windows-|macos-/.test(l) && /m=/.test(l)))
    assert.match(line, /\$FULL" = true/, `windows/macOS added to the matrix outside the FULL branch: ${line.trim()}`);
});

test('only checks.yml runs on every PR, and only on Linux', () => {
  for (const f of readdirSync(WF).filter(f => /\.ya?ml$/.test(f))) {
    const y = read(f), pr = section(y.replace(/^on:\n/m, ''), 'pull_request');
    if (!/^\s*pull_request:/m.test(y) || /paths:/.test(pr) || f === 'install.yml') continue; // install.yml: only its cheap `changes` job runs on every PR, the legs are gated by it
    assert.equal(f, 'checks.yml', `${f} runs on every PR: add a paths: filter or move the job into checks.yml`);
    assert.doesNotMatch(y, /runs-on:.*(windows|macos)/, 'checks.yml must stay on Linux');
  }
});

const FILES = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);
const MANIFEST = parseManifest(readFileSync(join(ROOT, 'kit.manifest'), 'utf8'));
const zips = (edited = []) => {
  const blobs = new Map(FILES.map(f => [f, Buffer.from(edited.includes(f) ? `${f} edited` : f)])), { by } = classify(FILES, MANIFEST);
  return Object.fromEntries(TIERS.map(t => {
    const { list, blob } = tierFiles(t, by, MANIFEST, blobs);
    return [t, zipEntries(zip(list.map(f => ({ name: `kit/${f}`, data: blob(f) })), '2026-01-01T00:00:00Z'))];
  }));
};
const BASE = zips();
const tiers = edited => { const head = zips(edited); return TIERS.filter(t => tierNeeded(edited, BASE[t], head[t]).run); };

test('install test runs exactly the tiers whose zip a change reaches', () => {
  assert.deepEqual(tiers(['tmv/episode/make.mjs']), ['tmv'], 'a tmv engine change runs tmv and only tmv');
  assert.deepEqual(tiers(['tmv/README.md', 'core/README.md']), [], 'docs that ship change no install');
  assert.deepEqual(tiers(['core/render/mux.mjs']), ['pro', 'tmv'], 'core code ships in both zips');
  assert.deepEqual(tiers(['.claude/skills/verify/SKILL.md', 'test/unit/ci-policy.test.mjs']), [], 'dev-only files are in no zip');
  assert.deepEqual(tiers(['test/clean-install.mjs']), ['pro', 'tmv'], 'a change to the test itself runs both');
  assert.deepEqual(tiers(['test/tmv-smoke.mjs']), ['pro', 'tmv'], 'so does a change to the ci-smoke episode');
});

test('zipEntries reads back what zip wrote, stored and deflated', () => {
  const big = Buffer.alloc(4096, 'a'), z = zip([{ name: 'k/a.txt', data: Buffer.from('hi') }, { name: 'k/d/b.bin', data: big }], '2026-01-01T00:00:00Z');
  const sha = d => createHash('sha256').update(d).digest('hex');
  assert.deepEqual([...zipEntries(z)], [['a.txt', sha(Buffer.from('hi'))], ['d/b.bin', sha(big)]]);
});

test('Linux CI draws the smoke at 4 fps and the full sample at 8, hand-draw at 4 (its software render ran past 80 min at 8)', () => {
  assert.equal(ciFps({ platform: 'linux', full: false, style: 'handdraw' }), 4);
  assert.equal(ciFps({ platform: 'linux', full: false }), 4);
  assert.equal(ciFps({ platform: 'linux', full: true }), 8);
  assert.equal(ciFps({ platform: 'linux', full: true, style: 'paper' }), 8);
  assert.equal(ciFps({ platform: 'linux', full: true, style: 'handdraw' }), 4);
  assert.equal(ciFps({ platform: 'darwin', full: true, style: 'handdraw' }), undefined, 'machines with a GPU render at the episode fps');
});

test('the whole tmv sample runs nightly on main, for a tag, by hand or with the PR label full-episode; a plain PR makes ci-smoke', () => {
  assert.equal(fullEpisode({ event: 'schedule', ref: 'refs/heads/main' }), true);
  assert.equal(fullEpisode({ event: 'schedule', ref: 'refs/heads/ci/x' }), false, 'a schedule runs the full episode only on main');
  assert.equal(fullEpisode({ event: 'pull_request', ref: 'refs/pull/9/merge', labels: [] }), false, 'a plain PR never runs the full episode');
  assert.equal(fullEpisode({ event: 'pull_request', ref: 'refs/pull/9/merge', labels: ['test-all-os'] }), false);
  assert.equal(fullEpisode({ event: 'pull_request', ref: 'refs/pull/9/merge', labels: ['full-episode'] }), true);
  assert.equal(fullEpisode({ event: 'push', ref: 'refs/tags/v1.6.0' }), true);
  assert.equal(fullEpisode({ event: 'workflow_dispatch', ref: 'refs/heads/main' }), true);
  assert.equal(fullEpisode({ event: 'pull_request', ref: 'refs/pull/9/merge', labels: ['full-episode'], base: 'lane/paper' }), false, 'a lane PR never runs the full episode');
  assert.equal(fullEpisode({ event: 'pull_request', ref: 'refs/pull/9/merge', labels: ['full-episode'], base: 'main' }), true, 'a lane to main PR with the label does');
  const y = read('install.yml');
  assert.match(y, /full=\$\(node release\/install-needed\.mjs --full-episode\); full=\$\{full#full=\}/, 'the matrix step decides the episode with fullEpisode()');
  assert.deepEqual(y.match(/--full-episode/g).length, 2, 'the clean-install run passes --full-episode only from matrix.episode');
  assert.match(y, /test\/clean-install\.mjs "[^"]+" \$\{\{ matrix\.episode == 'full' && '--full-episode' \|\| '' \}\}/);
  assert.deepEqual(y.split('\n').filter(l => /"episode":/.test(l)).map(l => /ubuntu/.test(l) && !/windows|macos/.test(l)), [true], 'the full episode runs on the Linux tmv leg only');
});

test('lane/** PRs: checks run, never the five machines, main PRs unchanged', () => {
  for (const f of ['checks.yml', 'install.yml']) {
    const y = read(f);
    assert.match(section(y.replace(/^on:\n/m, ''), 'pull_request'), /branches: \[main, 'lane\/\*\*'\]/, `${f} runs for PRs into main and lane/**`);
  }
  const full = read('install.yml').match(/^ {10}FULL: (.*)$/m)[1];
  assert.match(full, /startsWith\(github\.ref, 'refs\/tags\/v'\)/, 'tags stay FULL');
  assert.match(full, /workflow_dispatch/, 'manual runs stay FULL');
  assert.match(full, /'test-all-os'\) && !startsWith\(github\.base_ref, 'lane\/'\)/, 'the test-all-os label never makes a lane PR FULL');
});

test('the tmv smoke renders in the styles a PR touches (all of them for shared code); the full episode in every built style', () => {
  const built = ['3d', 'paper', 'handdraw'];
  assert.deepEqual(smokeStyles(['tmv/episode/paper/main.js'], built), ['paper']);
  assert.deepEqual(smokeStyles(['tmv/episode/handdraw/main.js'], built), ['handdraw']);
  assert.deepEqual(smokeStyles(['tmv/episode/paper/cards.js', 'tmv/episode/handdraw/index.html'], built), ['paper', 'handdraw']);
  assert.deepEqual(smokeStyles(['core/character-card.mjs'], built), built, 'shared code smokes every built style');
  assert.deepEqual(smokeStyles(['core/character-card.mjs', 'tmv/episode/paper/cards.js'], built), built, 'shared code plus one style dir still smokes all');
  for (const f of ['tmv/episode/make.mjs', 'tmv/episode/timeline.js', 'core/paper-figure.js', 'tmv/episode/voice.py', 'tmv/episode/gates.py', 'tmv/episode/fonts/InterTight-var.woff2', 'core/render/mux.mjs'])
    assert.deepEqual(smokeStyles([f], built), built, `${f} is shared code`);
  assert.deepEqual(smokeStyles(['tmv/README.md', 'core/README.md', 'docs/x.md'], built), ['3d'], 'docs touch no engine');
  assert.deepEqual(smokeStyles(['test/unit/x.test.mjs'], built), ['3d'], 'tests-only changes name no style');
  assert.deepEqual(smokeStyles(['tmv/episode/paper/main.js', 'tmv/episode/paper/README.md'], built), ['paper'], 'a doc beside a style file does not widen it');
  assert.deepEqual(smokeStyles(['tmv/episode/engines.mjs'], ['3d', 'paper']), ['3d', 'paper'], 'the registry change smokes every built style');
  assert.deepEqual(smokeStyles(['tmv/episode/handdraw/x.js'], ['3d', 'paper']), ['3d'], 'a style not built here falls back to 3d');
  assert.ok(builtStyles(ROOT).includes('3d'));
  const y = read('install.yml');
  assert.match(y, /STYLES: \$\{\{ steps\.f\.outputs\.styles \}\}/, 'the matrix step reads the smoke styles the changes step decided');
  assert.match(y, /\[ "\$full" = true \] && node release\/install-needed\.mjs --built-styles/, 'the full episode takes every built style');
  assert.match(y, /for st in \$\{styles\/\/,\/ \}; do m=.*"style":"'\$st'"/, 'one Linux tmv leg per style');
  assert.match(y, /test\/clean-install\.mjs .*format\('--style \{0\}', matrix\.style\)/, 'the leg passes its style to the install test');
  assert.match(y, /format\('tmv-\{0\}-episode-\{1\}-\{2\}-\{3\}', matrix\.episode \|\| 'smoke', matrix\.style \|\| '3d'/, 'each style uploads its own episode');
});

test('checks.yml runs the fast tier with its budget, and the heavy files on Linux legs before merge, nightly and with heavy-all', async () => {
  const { FAST, HEAVY } = await import('../tier.mjs');
  assert.deepEqual(FAST, { fileSecs: 15, wallSecs: 120 }, 'the fast budget is pinned: loosening it is a reviewed change to this test');
  assert.deepEqual(HEAVY, { fileSecs: 480, legSecs: 480, shards: 4 });
  assert.equal((y => y.match(/uses: actions\/setup-node@v4\n\s+with:\n\s+node-version: 22\n/g)?.length)(read('checks.yml')), 2, 'both jobs pin Node 22: test/trace.mjs needs module.registerHooks (22.15+)');
  for (const f of readdirSync(WF).filter(f => /\.ya?ml$/.test(f)))
    assert.doesNotMatch(read(f), /node --test[^\n]*test\/unit/, `${f} runs test/unit with a raw glob, which puts heavy files back in the fast job`);
  const y = read('checks.yml'), heavy = y.slice(y.indexOf('\n  heavy:'));
  assert.match(section(y.slice(0, y.indexOf('\n  heavy:')), 'checks'), /run: node test\/tier\.mjs fast\n/, 'the checks job runs the fast tier');
  assert.match(heavy, /runs-on: ubuntu-/);
  assert.doesNotMatch(heavy, /windows|macos/);
  for (const m of y.matchAll(/timeout-minutes: (\d+)/g)) assert.ok(+m[1] <= 10, `timeout-minutes ${m[1]} is over 10`);
  assert.match(heavy, new RegExp(`leg: \\[${Array.from({ length: HEAVY.shards }, (_, i) => i + 1).join(', ')}\\]`), 'one matrix leg per HEAVY shard');
  assert.equal(heavy.match(new RegExp(`--shard \\$\\{\\{ matrix\\.leg \\}\\}/${HEAVY.shards}`, 'g')).length, 2);
  assert.match(y, /schedule:\n\s+- cron:/, 'every heavy file nightly on main');
  assert.match(section(y.replace(/^on:\n/m, ''), 'pull_request'), /types: \[[^\]]*labeled/, 'a label reruns the checks');
  assert.equal(heavy.match(/ALL: \$\{\{ \(github\.event_name != 'pull_request' && github\.event_name != 'merge_group'\) \|\| contains\(github\.event\.pull_request\.labels\.\*\.name, 'heavy-all'\) \}\}/g).length, 2, 'a merge-queue run picks heavy files by its diff, like a PR');
  assert.equal(heavy.match(/BASE: \$\{\{ github\.base_ref \|\| github\.event\.merge_group\.base_ref \}\}/g).length, 2, 'merge_group has no base_ref: the base comes from the event');
  assert.equal(heavy.match(/\[ "\$ALL" = true \] && echo --all \|\| echo --base "origin\/\$\{BASE#refs\/heads\/\}"/g).length, 2);
});

test('no workflow line is a plain YAML value holding ": " (GitHub then drops the whole workflow and no check runs, 28/11)', () => {
  for (const f of readdirSync(WF).filter(f => /\.ya?ml$/.test(f))) {
    let block = -1;
    for (const [i, line] of read(f).split('\n').entries()) {
      const indent = line.search(/\S/);
      if (block >= 0 && (indent > block || indent < 0)) continue;
      block = -1;
      const m = line.match(/^(\s*)(?:- )?[\w-]+: (.+)$/);
      if (!m) continue;
      if (/^[|>]/.test(m[2])) { block = m[1].length; continue; }
      assert.ok(/^['"{[]/.test(m[2]) || !m[2].includes(': '), `${f}:${i + 1} needs quotes: ${line.trim()}`);
    }
  }
});
