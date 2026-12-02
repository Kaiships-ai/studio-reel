// The Mac Pro has one repo, ~/studio-reel-pro. A tracked file never names another studio-reel checkout path in any
// spelling (a literal, ~/, $HOME, ${HOME}, /Users/x, /home/x, Desktop/kaiships/, or built in code as
// homedir() joined with the Desktop/kaiships name), whether or not the line says Pro: the repo has no use for a checkout
// path other than the Pro's own and Kai's main checkout, and a Pro keyword on another line (a code block under "On the
// Pro") defeats any per-line reading (02/12 reviews of #271). A path not followed by -pro / -pro-jobs / any -suffix fails
// unless that exact line is in ALLOWED: Kai's main checkout named on purpose (the preflight that refuses it and its tests).
// No whole-file exemptions: each allowed line is its file plus a text the line holds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path';
import { noGitEnv } from '../../tools/run/git-env.mjs';

const ROOT = path.resolve(import.meta.dirname, '../..');
const NAME = 'studio-' + 'reel';
// a path that ends in the checkout name: a home or Desktop/kaiships prefix, or homedir() joined with it
// 1) NAME right after a path separator (any prefix: ~, $HOME, "$HOME", ${homedir()}, /Users, /home, /opt, /Volumes, C:\\Users, %USERPROFILE%),
// except a URL (github.com/<org>/NAME) or a sibling (../NAME); 2) NAME as a bare quoted word on a line that reads the home dir (homedir, HOME, USERPROFILE)
const PATH_RE = new RegExp(String.raw`(?<!\.\.)(?<!Kaiships-ai)[/\\]${NAME}(?![-\w]|\.md)`);
const QUOTED_RE = new RegExp(String.raw`['"\`]${NAME}['"\`]`), HOMEY_RE = /homedir|HOME|USERPROFILE/;
const bare = l => HOMEY_RE.test(l) && QUOTED_RE.test(l);
// Kai's main checkout, named on purpose: [file, text the line holds, why]
const ALLOWED = [
  ['tools/run/preflight.mjs', "join(homedir(), 'Desktop/kaiships/" + NAME + "')", 'the main checkout the preflight refuses'],
  ['test/unit/preflight.test.mjs', "main: '/u/Desktop/kaiships/" + NAME + "'", 'fixture: the main checkout'],
  ['test/unit/preflight.test.mjs', "cli('/Users/kienbeovl/Desktop/kaiships/" + NAME + "/.githooks')", 'control: hooksPath in the main checkout'],
  ['test/unit/preflight.test.mjs', 'core.hooksPath is \\/Users\\/kienbeovl\\/Desktop\\/kaiships\\/' + NAME, 'expected message for that control'],
  ['test/unit/preflight.test.mjs', "push(\"'core.hooksPath'='/Users/kienbeovl/Desktop/kaiships/" + NAME + "/.githooks'\")", 'control: a push -c hooksPath'],
  ['test/unit/preflight.test.mjs', "GIT_CONFIG_VALUE_0: '/Users/kienbeovl/Desktop/kaiships/" + NAME + "/.githooks'", 'control: the hook env'],
  ['.claude/CLAUDE.md', 'the checkout is not `~/Desktop/kaiships/' + NAME + '`', 'the rule that refuses the main checkout'],
];
// an allowed text is cut out of its line, so a second path on the same line still fails
const rest = (rel, line) => ALLOWED.reduce((l, [f, t]) => f === rel ? l.split(t).join('') : l, line);
export const faults = (rel, text) => text.split('\n').flatMap((l, i) => {
  const r = rest(rel, l.slice(0, 4000));
  return r.includes(NAME) && (PATH_RE.test(r) || bare(r)) ? [`${rel}:${i + 1}: ${l.trim().slice(0, 140)}`] : [];
});

test('no tracked file names a studio-reel checkout path other than ~/studio-reel-pro, except Kai\'s main checkout on the allowed lines', () => {
  const ls = spawnSync('git', ['ls-files', '-z', '--', '.', ':!films'], { cwd: ROOT, encoding: 'utf8', env: noGitEnv(), maxBuffer: 1 << 28 });
  assert.equal(ls.status, 0, ls.stderr);
  const bad = ls.stdout.split('\0').filter(f => f && /\.(mjs|js|json|md|yml|yaml|html|sh|txt|toml|manifest)$/.test(f) && fs.existsSync(path.join(ROOT, f)))
    .flatMap(f => { const t = fs.readFileSync(path.join(ROOT, f), 'utf8'); return t.length > 5e6 ? [] : faults(f, t); });
  assert.deepEqual(bad, []);
});

test('every allowed line is still there (a stale allowance fails)', () => {
  for (const [f, t] of ALLOWED) assert.ok(fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').some(l => l.includes(t)), `${f}: ${t}`);
});

test('controls from the 02/12 reviews: each spelling of an old checkout path must fail', () => {
  const D = 'Desktop/kaiships/' + NAME;
  const must = [
    `PRO_REPO=/Users/kienbeovl/${D}`,
    `orca terminal create --environment mac-pro --worktree path:/Users/kienbeovl/${D}`,
    `On the Pro, run from the repo:\n  cd ~/${D}`,
    `const repo = join(homedir(), '${D}');   // mac-pro`,
    `const repo = join(homedir(), "${D}")`,
    'Run it on THE PRO in ~/' + NAME, 'the pro: cd $HOME/' + NAME, 'cd ${HOME}/' + NAME + '/tools',
    `ssh pro "cd ~/${D} && git pull"`,
    '${homedir()}/' + NAME, "process.env.HOME + '/" + NAME + "'", "join(process.env.HOME, '" + NAME + "')", '"$HOME"/' + NAME,
    'C:\\Users\\x\\' + NAME, '/Volumes/x/' + NAME, '%USERPROFILE%\\' + NAME,
    `repo is ${D}`, '/home/x/' + NAME, '~/code/' + NAME,
  ];
  for (const t of must) assert.equal(faults('x', t).length, 1, t);
  const fine = ['PRO_REPO=/Users/kienbeovl/studio-reel-pro', 'slots in ~/studio-reel-pro-jobs', 'https://github.com/Kaiships-ai/' + NAME,
    'ln -s ../' + NAME + '/node_modules node_modules', 'the ' + NAME + ' library'];
  for (const t of fine) assert.deepEqual(faults('x', t), [], t);
  assert.equal(faults('test/unit/preflight.test.mjs', "main: '/u/Desktop/kaiships/" + NAME + "'").length, 0, 'the allowed line');
  assert.equal(faults('test/unit/preflight.test.mjs', "main: '/u/Desktop/kaiships/" + NAME + "' and ~/" + NAME).length, 1, 'a second path on an allowed line');
  assert.equal(faults('test/unit/preflight.test.mjs', "on the Pro ~/" + D).length, 1, 'the same file, another line: not exempt');
});
