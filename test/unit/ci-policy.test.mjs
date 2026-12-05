// Actions minutes are a monthly budget on a private repo (macOS x10, Windows x2). Kai: "not every PR runs the
// install tests". These checks fail when a workflow change would spend minutes on every PR again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { ROOT } from '../../kit/env.mjs';
import { TIERS, tierNeeded, zipEntries } from '../../release/install-needed.mjs';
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
  assert.deepEqual(tiers(['core/README.md']), [], 'docs that ship change no install');
  assert.deepEqual(tiers(['core/render/mux.mjs']), ['stick'], 'core code ships in the zip');
  assert.deepEqual(tiers(['.claude/skills/verify/SKILL.md', 'test/unit/ci-policy.test.mjs']), [], 'dev-only files are in no zip');
  assert.deepEqual(tiers(['test/clean-install.mjs']), ['stick'], 'a change to the test itself runs it');
});

test('zipEntries reads back what zip wrote, stored and deflated', () => {
  const big = Buffer.alloc(4096, 'a'), z = zip([{ name: 'k/a.txt', data: Buffer.from('hi') }, { name: 'k/d/b.bin', data: big }], '2026-01-01T00:00:00Z');
  const sha = d => createHash('sha256').update(d).digest('hex');
  assert.deepEqual([...zipEntries(z)], [['a.txt', sha(Buffer.from('hi'))], ['d/b.bin', sha(big)]]);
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


test('checks.yml runs the fast tier with its budget, and the heavy files on Linux legs before merge, nightly and with heavy-all', async () => {
  const { FAST, HEAVY, SPEED } = await import('../tier.mjs');
  assert.deepEqual(FAST, { fileSecs: 15, wallSecs: 120 }, 'the fast budget is pinned: loosening it is a reviewed change to this test');
  assert.deepEqual(SPEED, { refMs: 190, min: 1, max: 1.6 }, 'the speed scaling is pinned: a lower refMs or a higher max loosens the budget');
  assert.match(readFileSync(join(ROOT, 'test/tier.mjs'), 'utf8'), /limit = fastLimit\(ms\)[\s\S]*budget\(results, limit, wall, 'fast'\)/, 'fast() checks the run against the scaled limit');
  assert.deepEqual(HEAVY, { fileSecs: 480, legSecs: 480, shards: 4 });
  assert.equal((y => y.match(/uses: actions\/setup-node@v4\n\s+with:\n\s+node-version: 22\n/g)?.length)(read('checks.yml')), 3, 'every job pins Node 22: test/trace.mjs needs module.registerHooks (22.15+)');
  for (const f of readdirSync(WF).filter(f => /\.ya?ml$/.test(f)))
    assert.doesNotMatch(read(f), /node --test[^\n]*test\/unit/, `${f} runs test/unit with a raw glob, which puts heavy files back in the fast job`);
  const y = read('checks.yml'), heavy = y.slice(y.indexOf('\n  heavy:'));
  const checks = section(y.slice(0, y.indexOf('\n  heavy:')), 'checks');
  assert.match(checks, /EVENT: \$\{\{ github\.event_name \}\}\n\s+BASE: \$\{\{ github\.base_ref \}\}\n\s+run: node test\/tier\.mjs fast \$\(\[ "\$EVENT" = pull_request \] && echo --base "origin\/\$BASE"\)\n/, 'the checks job runs the fast tier: picked by the diff only on a pull_request, every file in the merge queue and nightly');
  assert.equal(checks.match(/node test\/tier\.mjs fast/g).length, 1, 'one fast-tier step');
  assert.match(heavy, /runs-on: ubuntu-/);
  assert.doesNotMatch(heavy, /windows|macos/);
  for (const m of y.matchAll(/timeout-minutes: (\d+)/g)) assert.ok(+m[1] <= 10, `timeout-minutes ${m[1]} is over 10`);
  assert.match(heavy, new RegExp(`leg: \\[${Array.from({ length: HEAVY.shards }, (_, i) => i + 1).join(', ')}\\]`), 'one matrix leg per HEAVY shard');
  assert.equal(heavy.match(new RegExp(`--shard \\$\\{\\{ matrix\\.leg \\}\\}/${HEAVY.shards}`, 'g')).length, 2);
  assert.match(y, /schedule:\n\s+- cron:/, 'every heavy file nightly on main');
  assert.match(section(y.replace(/^on:\n/m, ''), 'pull_request'), /types: \[[^\]]*labeled/, 'a label reruns the checks');
  assert.equal(heavy.match(/ALL: \$\{\{ github\.event_name != 'pull_request' \|\| contains\(github\.event\.pull_request\.labels\.\*\.name, 'heavy-all'\) \}\}/g).length, 2, 'only a PR picks heavy files by its diff; the merge queue, the last gate before main, and the nightly run every heavy file');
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

test('checks.yml runs the mutant gate as its own job, on the same base as checks, picking exactly CHECK_DIRS', async () => {
  const { CHECK_DIRS } = await import('../../tools/run/mutantgate.mjs');
  const job = section(read('checks.yml'), 'mutants');
  assert.ok(job, 'checks.yml has a mutants job');
  assert.match(job, /run: node tools\/run\/mutantgate\.mjs --base "\$\{\{ steps\.pick\.outputs\.base \}\}"/);
  assert.match(job, /shell: bash/);
  assert.match(job, /base="origin\/\$\{BASE_REF#refs\/heads\/\}"/);
  assert.match(job, /\[ -n "\$BASE_REF" \] \|\| \{ echo [^}]*; exit 1; \}/, 'no base on a PR or merge group fails, never skips');
  assert.match(job, /--no-renames --diff-filter=AM/);
  const alts = job.match(/grep -E '\^\(([^)]*)\)'/)[1].split('|').map(a => a.replace(/\\\./g, '.').replace(/\$$/, ''));
  assert.deepEqual(alts, CHECK_DIRS, 'the pick regex lists exactly CHECK_DIRS');
});
