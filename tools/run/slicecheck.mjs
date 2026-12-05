#!/usr/bin/env node
// A PR that changes what the bulls slice shows carries the slice gate's verdict in its body (tools/run/slicegate.mjs regress,
// then verdict): `Slice gate: projob regress-<sha12>-<hhmm> · vs b: … · vs c: …`, rendered on the Pro from a commit of this
// branch after which no pipeline file changed. CI cannot reach the Pro: the id names the commit it rendered, and that is checked.
//   node tools/run/slicecheck.mjs [--base <ref> (origin/main)] [--body <PR body text> | --pr <n> (the body as it is now, gh) | $PR_BODY]
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { LINE, GOLDEN, RECEIPT, verdictLine } from './slicegate.mjs';
import { noGitEnv } from './git-env.mjs';

const glob = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*')
  .replaceAll('\u0000', '(?:.*/)?').replaceAll('\u0001', '.*') + '$');
export const PIPELINE = ['styles/stick-man/tools/run/oneline*.mjs', 'styles/stick-man/tools/run/recipe.mjs', 'styles/stick-man/recipes/**', 'styles/stick-man/formats/**',
  'styles/stick-man/engine/**', 'styles/stick-man/kit/**', 'styles/stick-man/tools/render/**', 'test/fixtures/regress/**'].map(glob);
export const touches = files => files.filter(f => PIPELINE.some(r => r.test(f)));

/** null when the body is fine for these changed files, else why not; git(args) runs git and returns its stdout; only this
 *  branch's own commits after the rendered one count (not the base's, nor a merge of it) */
const sha256 = b => createHash('sha256').update(b).digest('hex');
export const stillKey = b => { const e = b.indexOf(Buffer.from([0xff, 0xd9])); return sha256(e < 0 ? b : b.subarray(0, e + 2)); };
const isJpeg = b => b?.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export function receiptFault(id, sha, line, blob, seen = new Map()) {
  const at = `${RECEIPT}/${id}`, raw = blob(`${at}/receipt.json`);
  if (!raw) return `${id}: no ${at}/receipt.json in this branch: a typed line has no render behind it (node tools/run/slicegate.mjs verdict writes the receipt and the blind stills; commit them)`;
  let R; try { R = JSON.parse(raw.toString('utf8')); } catch { return `${id}: ${at}/receipt.json is not JSON`; }
  if (R?.id !== id || R.sha !== sha) return `${id}: the receipt is for ${R?.id} at ${R?.sha}, not ${id} at ${sha}`;
  const files = R.files && typeof R.files === 'object' ? R.files : {}, keys = {};
  for (const g of Object.keys(GOLDEN)) {
    for (const tag of ['X', 'Y']) if (!Object.keys(files).some(f => f.startsWith(`${g}/${tag}`) && f.endsWith('.jpg'))) return `${id}: the receipt has no ${g}/${tag}*.jpg still`;
    if (!files[`${g}/key.json`]) return `${id}: the receipt has no ${g}/key.json`;
  }
  for (const [f, h] of Object.entries(files)) {
    const b = /^[\w.-]+\/[\w.-]+$/.test(f) ? blob(`${at}/${f}`) : null;
    if (!b) return `${id}: ${at}/${f} is not in this branch`;
    if (sha256(b) !== h) return `${id}: ${at}/${f} does not match the sha256 its receipt names`;
    if (f.endsWith('.jpg') && !isJpeg(b)) return `${id}: ${at}/${f} is not a JPEG`;
    if (f.endsWith('.jpg') && seen.has(stillKey(b)) && seen.get(stillKey(b)) !== id) return `${id}: ${at}/${f}: these stills belong to ${seen.get(stillKey(b))}`;
    if (f.endsWith('/key.json')) {
      let k; try { k = JSON.parse(b.toString('utf8')); } catch { return `${id}: ${at}/${f} is not JSON`; }
      if (k?.id !== id || k.sha !== sha) return `${id}: ${at}/${f} was written for ${k?.id} at ${k?.sha}`;
      keys[f.split('/')[0]] = k;
    }
  }
  let want; try { want = verdictLine(id, { b: R.b, c: R.c }, keys); } catch (e) { return `${id}: the receipt's answers: ${e.message}`; }
  return want === line ? null : `${id}: the body's line is not the one its receipt's answers and keys give ("${want}")`;
}

export function slicecheck(files, body, git, base = 'origin/main', blob = () => null, seen = new Map()) {
  const hit = touches(files);
  if (!hit.length) return null;
  const all = (body || '').match(new RegExp(LINE.source, 'gm')) || [];
  if (all.length > 1) return `the body has ${all.length} "Slice gate:" lines; keep exactly one`;
  const m = LINE.exec(body || '');
  if (!m) return `this PR changes the pipeline (${hit.slice(0, 3).join(', ')}${hit.length > 3 ? ` +${hit.length - 3}` : ''}) and its body has no line "Slice gate: projob regress-<sha12>-<hhmm> · vs b: <machine better|golden better|equal> · vs c: <…>" (node tools/run/slicegate.mjs regress --sha <head>, then verdict)`;
  const [, id, sha12] = m;
  let sha;
  try { sha = git(['rev-parse', '--verify', '--quiet', `${sha12}^{commit}`]).trim(); } catch { sha = ''; }
  if (!sha) return `${id}: no commit ${sha12} in this repository`;
  try { git(['merge-base', '--is-ancestor', sha, 'HEAD']); } catch { return `${id}: ${sha12} is not a commit of this branch`; }
  const after = touches(git(['log', '--no-merges', '--format=', '--name-only', `${sha}..HEAD`, `^${base}`]).split('\n').filter(Boolean));
  if (after.length) return `${id}: rendered at ${sha12}, and the pipeline changed after it (${after.slice(0, 3).join(', ')}): run the slice gate again on the head`;
  return receiptFault(id, sha, m[0], blob, seen);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o } = parseArgs({ options: { base: { type: 'string', default: 'origin/main' }, body: { type: 'string' }, pr: { type: 'string' } } });
  const git = a => execFileSync('git', a, { encoding: 'utf8', env: noGitEnv(), stdio: ['ignore', 'pipe', 'pipe'] });
  const files = git(['diff', '--name-only', `${o.base}...HEAD`]).split('\n').filter(Boolean);
  const body = o.body ?? (o.pr ? execFileSync('gh', ['pr', 'view', o.pr, '--json', 'body', '-q', '.body'], { encoding: 'utf8', timeout: 30000 }) : process.env.PR_BODY ?? '');
  const blob = p => { try { return execFileSync('git', ['cat-file', 'blob', `HEAD:${p}`], { env: noGitEnv(), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); } catch { return null; } };
  const seen = new Map(), cat = (ref, p) => { try { return execFileSync('git', ['cat-file', 'blob', `${ref}:${p}`], { env: noGitEnv(), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); } catch { return null; } };
  for (const p of git(['ls-tree', '-r', '--name-only', o.base, '--', RECEIPT]).split('\n').filter(f => f.endsWith('.jpg'))) {
    const b = cat(o.base, p); if (b) seen.set(stillKey(b), p.split('/')[2]);
  }
  const why = slicecheck(files, body, git, o.base, blob, seen);
  console.log(why ? `slice gate: FAIL: ${why}` : touches(files).length ? `slice gate: ${LINE.exec(body)[0]}` : 'slice gate: not needed (no pipeline file changed)');
  process.exit(why ? 1 : 0);
}
