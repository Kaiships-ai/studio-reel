#!/usr/bin/env node
// A PR that changes what the bulls slice shows carries the slice gate's verdict in its body (tools/run/slicegate.mjs regress,
// then verdict): `Slice gate: projob regress-<sha12>-<hhmm> · vs b: … · vs c: …`, rendered on the Pro from a commit of this
// branch after which no pipeline file changed. CI cannot reach the Pro: the id names the commit it rendered, and that is checked.
//   node tools/run/slicecheck.mjs [--base <ref> (origin/main)] [--body <PR body text> | --pr <n> (the body as it is now, gh) | $PR_BODY]
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { LINE } from './slicegate.mjs';
import { noGitEnv } from './git-env.mjs';

const glob = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*')
  .replaceAll('\u0000', '(?:.*/)?').replaceAll('\u0001', '.*') + '$');
export const PIPELINE = ['styles/stick-man/tools/run/oneline*.mjs', 'styles/stick-man/tools/run/recipe.mjs', 'styles/stick-man/recipes/**', 'styles/stick-man/formats/**',
  'styles/stick-man/engine/**', 'styles/stick-man/kit/**', 'styles/stick-man/tools/render/**', 'test/fixtures/regress/**'].map(glob);
export const touches = files => files.filter(f => PIPELINE.some(r => r.test(f)));

/** null when the body is fine for these changed files, else why not; git(args) runs git and returns its stdout; only this
 *  branch's own commits after the rendered one count (not the base's, nor a merge of it) */
export function slicecheck(files, body, git, base = 'origin/main') {
  const hit = touches(files);
  if (!hit.length) return null;
  const m = LINE.exec(body || '');
  if (!m) return `this PR changes the pipeline (${hit.slice(0, 3).join(', ')}${hit.length > 3 ? ` +${hit.length - 3}` : ''}) and its body has no line "Slice gate: projob regress-<sha12>-<hhmm> · vs b: <machine better|golden better|equal> · vs c: <…>" (node tools/run/slicegate.mjs regress --sha <head>, then verdict)`;
  const [, id, sha12] = m;
  let sha;
  try { sha = git(['rev-parse', '--verify', '--quiet', `${sha12}^{commit}`]).trim(); } catch { sha = ''; }
  if (!sha) return `${id}: no commit ${sha12} in this repository`;
  try { git(['merge-base', '--is-ancestor', sha, 'HEAD']); } catch { return `${id}: ${sha12} is not a commit of this branch`; }
  const after = touches(git(['log', '--no-merges', '--format=', '--name-only', `${sha}..HEAD`, `^${base}`]).split('\n').filter(Boolean));
  if (after.length) return `${id}: rendered at ${sha12}, and the pipeline changed after it (${after.slice(0, 3).join(', ')}): run the slice gate again on the head`;
  return null;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o } = parseArgs({ options: { base: { type: 'string', default: 'origin/main' }, body: { type: 'string' }, pr: { type: 'string' } } });
  const git = a => execFileSync('git', a, { encoding: 'utf8', env: noGitEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
  const files = git(['diff', '--name-only', `${o.base}...HEAD`]).split('\n').filter(Boolean);
  const body = o.body ?? (o.pr ? execFileSync('gh', ['pr', 'view', o.pr, '--json', 'body', '-q', '.body'], { encoding: 'utf8', timeout: 30000 }) : process.env.PR_BODY ?? '');
  const why = slicecheck(files, body, git, o.base);
  console.log(why ? `slice gate: FAIL: ${why}` : touches(files).length ? `slice gate: ${LINE.exec(body)[0]}` : 'slice gate: not needed (no pipeline file changed)');
  process.exit(why ? 1 : 0);
}
