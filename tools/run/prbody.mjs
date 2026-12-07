#!/usr/bin/env node
// The PR description check: every PR says what changes (main | this PR), what is not covered and what was tested, and a PR that
// changes how a reel or the studio looks shows main | this PR evidence. Rules, each with the fix in its message:
//   `## What changes`    (or `## What changed`) a table with a main column and a this PR column (and at least one row)
//   `Not covered:`       a line (or a `## Not covered` heading), even when it says "nothing"
//   `## Tests`           a `| Check | Result |` table (and at least one row)
//   `## Live evidence`   an image or a table, when the diff touches styles/stick-man/, kit/, core/ or a studio UI path
//   `Slice gate:`        the bulls slice verdict, when the diff touches the stick-man pipeline (tools/run/slicegate.mjs regress)
// The template is .github/PULL_REQUEST_TEMPLATE.md. The slice rule is the old tools/run/slicecheck.mjs: the verdict is rendered on
// the Pro from a commit of this branch, CI cannot reach it, so the id names the commit it rendered and that is checked here.
//   node tools/run/prbody.mjs --pr <n> [--repo owner/name] [--base origin/main] [--body <text> | --body-file <file>]
// The body is read at run time with `gh api repos/<repo>/pulls/<n> --jq .body`, never from the event payload, which goes stale
// on a rerun.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { LINE, GOLDEN, RECEIPT, verdictLine } from './slicegate.mjs';
import { noGitEnv } from './git-env.mjs';

/** Paths whose change shows on screen: the stick-man kit and engine (and the quay studio UI in it), kit/, core/, the queue's web page. */
export const LOOK_PATHS = ['styles/stick-man/', 'kit/', 'core/', 'tools/run/projob-web.mjs'];

const glob = g => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\//g, '\u0000').replace(/\*\*/g, '\u0001').replace(/\*/g, '[^/]*')
  .replaceAll('\u0000', '(?:.*/)?').replaceAll('\u0001', '.*') + '$');
export const PIPELINE = ['styles/stick-man/tools/run/oneline*.mjs', 'styles/stick-man/tools/run/recipe.mjs', 'styles/stick-man/recipes/**', 'styles/stick-man/formats/**',
  'styles/stick-man/engine/**', 'styles/stick-man/kit/**', 'styles/stick-man/tools/render/**', 'test/fixtures/regress/**'].map(glob);
export const touches = files => files.filter(f => PIPELINE.some(r => r.test(f)));

/** null when the body is fine for these changed files, else why not; git(args) runs git and returns its stdout; only this
 *  branch's own commits after the rendered one count (not the base's, nor a merge of it) */
const sha256 = b => createHash('sha256').update(b).digest('hex');
const isJpeg = b => b?.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export function receiptFault(id, sha, line, blob) {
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
    if (f.endsWith('/key.json')) {
      let k; try { k = JSON.parse(b.toString('utf8')); } catch { return `${id}: ${at}/${f} is not JSON`; }
      if (k?.id !== id || k.sha !== sha) return `${id}: ${at}/${f} was written for ${k?.id} at ${k?.sha}`;
      keys[f.split('/')[0]] = k;
    }
  }
  for (const f of Object.keys(files)) { const m = /^([\w.-]+)\/X(\d+)\.jpg$/.exec(f), y = m && `${m[1]}/Y${m[2]}.jpg`; if (y && files[y] === files[f]) return `${id}: ${at}/${f} and ${y} are the same picture: no render was compared`; }
  let want; try { want = verdictLine(id, { b: R.b, c: R.c }, keys); } catch (e) { return `${id}: the receipt's answers: ${e.message}`; }
  return want === line ? null : `${id}: the body's line is not the one its receipt's answers and keys give ("${want}")`;
}

export function slicecheck(files, body, git, base = 'origin/main', blob = () => null) {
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
  return receiptFault(id, sha, m[0], blob);
}

const sections = body => {
  const out = [];
  for (const part of body.split(/^(?=## )/m)) { const m = part.match(/^## (.*)\n?/); if (m) out.push({ title: m[1].trim(), text: part.slice(m[0].length) }); }
  return out;
};
const cells = line => line.trim().replace(/^\||\|$/g, '').split('|').map(c => c.trim());
const isRule = line => /^\|[\s:|-]+\|?\s*$/.test(line.trim()) && line.includes('-');

export function tables(text) {
  const lines = text.split('\n'), out = [];
  for (let i = 0; i + 1 < lines.length; i++) {
    if (!lines[i].trim().startsWith('|') || !isRule(lines[i + 1])) continue;
    const rows = [];
    let j = i + 2;
    for (; j < lines.length && lines[j].trim().startsWith('|'); j++) rows.push(cells(lines[j]));
    out.push({ head: cells(lines[i]), rows });
    i = j - 1;
  }
  return out;
}

/** Drops HTML comments, but not one inside a code span or a fence, and never one that runs over a heading: a `<!--` in a code span must not eat the sections up to a later `-->`. */
export function stripComments(text) {
  const fence = /^(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n\1[`~]*[ \t]*(?=\n|$)|$)/gm;
  const plain = seg => seg.split(/(?=^#{1,6}[ \t])/m).map(b => b.replace(/(`+)(?!`)[\s\S]*?(?<!`)\1(?!`)|<!--[\s\S]*?-->/g, m => m.startsWith('<!--') ? '' : m)).join('');
  let out = '', at = 0;
  for (const m of text.matchAll(fence)) { out += plain(text.slice(at, m.index)) + m[0]; at = m.index + m[0].length; }
  return out + plain(text.slice(at));
}

const hasCols = (t, ...res) => res.every(re => t.head.some(c => re.test(c))) && t.rows.length > 0;
const MAIN = /\bmain\b/i, THIS = /\bthis pr\b/i;

/**
 * @param {string} body the PR description as it is now
 * @param {string[]} changedFiles the paths the diff touches
 * @param {{ git: (args: string[]) => string, base?: string, blob?: (path: string) => Buffer | null } | null} [ctx] git, for the slice gate rule; without it that rule is skipped
 * @returns {{ ok: boolean, missing: string[] }}
 */
export function checkBody(body, changedFiles, ctx = null) {
  const text = stripComments((body || '').replace(/\r/g, '')), missing = [], secs = sections(text);
  const find = title => secs.find(s => s.title.toLowerCase().startsWith(title));
  const todo = text.split('\n').find(l => /^\s*(?:[-*]\s*)?TODO\b/.test(l) || l.trim().startsWith('|') && cells(l).some(c => /^TODO\b/.test(c)));
  if (todo) missing.push(`the body still has a line from the template: "${todo.trim().slice(0, 80)}". Replace every TODO with what is true of this PR, or delete the line`);
  const changes = find('what changes') ?? find('what changed');
  if (!changes) missing.push('missing "## What changes": add it with a `| Situation | main | this PR |` table, one row per behaviour that differs');
  else if (!tables(changes.text).some(t => hasCols(t, MAIN, THIS))) missing.push('"## What changes" has no table with a main column and a this PR column and at least one row: use `| Situation | main | this PR |`');
  if (!/^\s*(?:[-*]\s*)?\**not covered\**\s*:/im.test(text) && !find('not covered')) missing.push('missing "Not covered:": add a line `Not covered: <what this PR does not check>`, or `Not covered: nothing` when that is true');
  const tests = find('tests');
  if (!tests) missing.push('missing "## Tests": add it with a `| Check | Result |` table of what you ran');
  else if (!tables(tests.text).some(t => hasCols(t, /^check$/i, /^result$/i))) missing.push('"## Tests" has no `| Check | Result |` table with at least one row');
  const look = changedFiles.find(f => LOOK_PATHS.some(p => f.startsWith(p)));
  if (look) {
    const where = LOOK_PATHS.find(p => look.startsWith(p)), evidence = find('live evidence');
    if (!evidence || !(/!\[[^\]]*\]\([^)]+\)/.test(evidence.text) || tables(evidence.text).some(t => t.rows.length)))
      missing.push(`missing "## Live evidence": this PR changes ${where}, add a main | this PR frame grid (node tools/run/prmedia.mjs <main.png> <pr.png> prints the table)`);
  }
  if (ctx) { const why = slicecheck(changedFiles, text, ctx.git, ctx.base, ctx.blob); if (why) missing.push(`Slice gate: ${why}`); }
  return { ok: !missing.length, missing };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { values: o } = parseArgs({ options: { base: { type: 'string', default: 'origin/main' }, body: { type: 'string' }, 'body-file': { type: 'string' }, pr: { type: 'string' }, repo: { type: 'string', default: process.env.GITHUB_REPOSITORY || 'Kaiships-ai/studio-reel' } } });
  const git = a => execFileSync('git', a, { encoding: 'utf8', env: noGitEnv(), stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1 << 26 });
  const blob = p => { try { return execFileSync('git', ['cat-file', 'blob', `HEAD:${p}`], { env: noGitEnv(), stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }); } catch { return null; } };
  if (o.body === undefined && o['body-file'] === undefined && !/^\d+$/.test(o.pr || '')) { console.error('usage: node tools/run/prbody.mjs --pr <n> [--repo owner/name] [--base origin/main] [--body <text> | --body-file <file>]'); process.exit(64); }
  const body = o.body ?? (o['body-file'] ? readFileSync(o['body-file'], 'utf8') : execFileSync('gh', ['api', `repos/${o.repo}/pulls/${o.pr}`, '--jq', '.body'], { encoding: 'utf8', timeout: 30000 }));
  const files = git(['diff', '--name-only', `${o.base}...HEAD`]).split('\n').filter(Boolean);
  const { ok, missing } = checkBody(body, files, { git, base: o.base, blob });
  if (!ok) { console.log(`PR description: ${missing.length} thing(s) to fix (edit the PR body; this check reruns when you do)\n${missing.map(m => `✗ ${m}`).join('\n')}`); process.exit(1); }
  console.log(`✓ PR description: what changes, not covered, tests${files.some(f => LOOK_PATHS.some(p => f.startsWith(p))) ? ', live evidence' : ''}${touches(files).length ? `\nslice gate: ${LINE.exec(body)[0]}` : ''}`);
}
