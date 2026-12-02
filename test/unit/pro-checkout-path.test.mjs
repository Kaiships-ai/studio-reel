// The Mac Pro has one repo, ~/studio-reel-pro. No tracked file names another checkout as the Pro's (02/12: WORKER.md and
// pro.mjs still sent Pro jobs to ~/Desktop/kaiships/studio-reel). A line about the Pro (mac-pro, PRO_REPO, "the Pro",
// "Mac Pro") never holds a studio-reel path that is not studio-reel-pro / studio-reel-pro-jobs.
// Left out: the files that name Kai's main checkout on purpose (the preflight that refuses it, its test, the rules table).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { noGitEnv } from '../../tools/run/git-env.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const ON_PURPOSE = new Set(['tools/run/preflight.mjs', 'test/unit/preflight.test.mjs', '.claude/CLAUDE.md', 'test/unit/pro-checkout-path.test.mjs']);
const PRO_LINE = /mac-pro|PRO_REPO|\bthe Pro\b|\bMac Pro\b|\bPro:|host: .pro./;
const OTHER = /(?:~|\$\{?HOME\}?|\/Users\/[\w.-]+)\/(?:Desktop\/kaiships\/)?studio-reel(?![-\w])/;
export const faults = (rel, text) => text.split('\n').flatMap((l, i) => PRO_LINE.test(l) && OTHER.test(l) ? [`${rel}:${i + 1}: ${l.trim().slice(0, 140)}`] : []);

test('no tracked file names a Mac Pro checkout other than ~/studio-reel-pro', () => {
  const ls = spawnSync('git', ['ls-files', '-z', '--', '.', ':!films'], { cwd: ROOT, encoding: 'utf8', env: noGitEnv(), maxBuffer: 1 << 28 });
  assert.equal(ls.status, 0, ls.stderr);
  const bad = ls.stdout.split('\0').filter(f => f && !ON_PURPOSE.has(f) && /\.(mjs|js|json|md|yml|yaml|html|sh|txt|toml)$/.test(f) && fs.existsSync(path.join(ROOT, f)))
    .flatMap(f => { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); return t.length > 5e6 ? [] : faults(f, t); });
  assert.deepEqual(bad, []);
});

test('control: the old Pro path put back is caught, the right one and Kai\'s main checkout away from the Pro are not', () => {
  const old = '/Users/kienbeovl/Desktop/kaiships/studio-' + 'reel';
  assert.equal(faults('x', `PRO_REPO=${old}`).length, 1);
  assert.equal(faults('x', `orca terminal create --environment mac-pro --worktree path:${old}`).length, 1);
  assert.equal(faults('x', 'On the Pro run it from ~/studio-' + 'reel and pull').length, 1);
  assert.equal(faults('x', 'PRO_REPO=$HOME/studio-' + 'reel').length, 1);
  assert.equal(faults('x', 'Pro: cd "${HOME}/Desktop/kaiships/studio-' + 'reel"').length, 1);
  assert.deepEqual(faults('x', 'PRO_REPO=/Users/kienbeovl/studio-reel-pro; slots in ~/studio-reel-pro-jobs on the Pro'), []);
  assert.deepEqual(faults('x', `Kai's main checkout ${old} never runs a render`), []);
});
