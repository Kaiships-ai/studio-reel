#!/usr/bin/env node
// Put main | this PR pictures where a PR body can show them: commit them to the orphan branch `pr-media` and print the markdown
// table `| main | this PR |` of their raw.githubusercontent.com URLs, for the "## Live evidence" section (tools/run/prbody.mjs).
//   node tools/run/prmedia.mjs [--dry-run] [--remote origin] [--repo owner/name] <main.png> <pr.png> [<main2.png> <pr2.png> ...]
// The commit is built with git plumbing on a temporary index, so the current checkout, index and branch are never touched. The
// same pictures give the same paths, so a rerun adds nothing. --dry-run builds the commit and prints the table without pushing.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { noGitEnv } from './git-env.mjs';

export const BRANCH = 'pr-media';
const KINDS = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp']);
const MAX_BYTES = 10 << 20;

/** @param {string[]} files main1, pr1, main2, pr2 ... @returns {{ dir: string, entries: { path: string, from: string }[], rows: { label: string, main: string, pr: string }[] }} */
export function plan(files) {
  if (!files.length || files.length % 2) throw new Error('give pairs: <main.png> <pr.png> [<main2.png> <pr2.png> ...]');
  const sha = createHash('sha256');
  for (const f of files) {
    if (!existsSync(f) || !statSync(f).isFile()) throw new Error(`${f}: no such file`);
    if (!KINDS.has(extname(f).toLowerCase())) throw new Error(`${f}: not a picture (${[...KINDS].join(', ')})`);
    if (statSync(f).size > MAX_BYTES) throw new Error(`${f}: over ${MAX_BYTES >> 20} MB`);
    sha.update(readFileSync(f));
  }
  const dir = sha.digest('hex').slice(0, 12), entries = [], rows = [];
  for (let i = 0; i < files.length; i += 2) {
    const n = i / 2 + 1, main = `${dir}/main-${n}${extname(files[i]).toLowerCase()}`, pr = `${dir}/pr-${n}${extname(files[i + 1]).toLowerCase()}`;
    entries.push({ path: main, from: files[i] }, { path: pr, from: files[i + 1] });
    rows.push({ label: basename(files[i + 1], extname(files[i + 1])), main, pr });
  }
  return { dir, entries, rows };
}

export const table = (rows, repo) => {
  const url = p => `https://raw.githubusercontent.com/${repo}/${BRANCH}/${p}`;
  return ['| | main | this PR |', '|---|---|---|', ...rows.map(r => `| ${r.label} | ![main](${url(r.main)}) | ![this PR](${url(r.pr)}) |`)].join('\n');
};

const git = (args, { cwd, env = {}, input } = {}) => execFileSync('git', args, { cwd, input, encoding: 'utf8', env: { ...noGitEnv(), ...env }, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1 << 26 }).trim();
const tryGit = (...a) => { try { return git(...a); } catch { return null; } };

/** The commit that adds `entries` on top of the remote's pr-media (an orphan commit when there is none); returns its sha. */
export function commitMedia(entries, { remote, cwd }) {
  const tip = tryGit(['ls-remote', remote, `refs/heads/${BRANCH}`], { cwd })?.split('\t')[0] || null;
  if (tip) git(['fetch', '--no-tags', '--quiet', remote, `refs/heads/${BRANCH}`], { cwd });
  const tmp = mkdtempSync(join(tmpdir(), 'prmedia-')), env = { GIT_INDEX_FILE: join(tmp, 'index') };
  try {
    if (tip) git(['read-tree', tip], { cwd, env });
    for (const e of entries) {
      const blob = git(['hash-object', '-w', '--', e.from], { cwd });
      git(['update-index', '--add', '--cacheinfo', `100644,${blob},${e.path}`], { cwd, env });
    }
    const tree = git(['write-tree'], { cwd, env });
    if (tip && git(['rev-parse', `${tip}^{tree}`], { cwd }) === tree) return { commit: tip, tip, pushed: false };
    const who = { GIT_AUTHOR_NAME: 'pr-media', GIT_AUTHOR_EMAIL: 'pr-media@localhost', GIT_COMMITTER_NAME: 'pr-media', GIT_COMMITTER_EMAIL: 'pr-media@localhost' };
    const commit = git(['commit-tree', tree, ...(tip ? ['-p', tip] : []), '-m', `pr-media: ${entries.length} picture(s)`], { cwd, env: who });
    return { commit, tip, pushed: true };
  } finally { rmSync(tmp, { recursive: true, force: true }); }
}

export function push(commit, { remote, cwd }) {
  git(['-c', 'core.hooksPath=/dev/null', 'push', '--quiet', remote, `${commit}:refs/heads/${BRANCH}`], { cwd });
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o, positionals: files } = parseArgs({ allowPositionals: true, options: {
    'dry-run': { type: 'boolean', default: false }, remote: { type: 'string', default: 'origin' }, repo: { type: 'string', default: process.env.GITHUB_REPOSITORY || 'Kaiships-ai/studio-reel' } } });
  try {
    const p = plan(files), cwd = process.cwd();
    const { commit, pushed } = commitMedia(p.entries, { remote: o.remote, cwd });
    if (pushed && !o['dry-run']) push(commit, { remote: o.remote, cwd });
    console.error(`${BRANCH}: ${o['dry-run'] ? 'dry run, nothing pushed' : pushed ? `pushed ${commit.slice(0, 8)}` : 'already there, nothing to push'} (${p.entries.length} picture(s) in ${p.dir}/)`);
    console.log(table(p.rows, o.repo));
  } catch (e) { console.error(`prmedia: ${(e.stderr || e.message).toString().trim()}`); process.exit(1); }
}
