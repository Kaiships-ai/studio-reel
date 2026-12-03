#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { pointerProblems } from '../../styles/stick-man/tools/gates/lib/rules.mjs';

export const NARRATE = /(\bPR ?#?\d+|#\d{2,3}\b|\bKai\b|\b\d{1,2}\/(?:1[0-2]|[1-9])\b|\b(?:review|round|judge) ?\d|\bused to\b|\bno longer\b|\bpreviously\b|\bwas changed\b|\bC[12]\b)/;
export const CODE = /^\s*(?:const |let |var |if \(|else\b|return\b|import |for \(|while \(|[\w.$]+\(.*\);\s*$|[\w.$\[\]]+ = .*;\s*$|\}\s*$)/;
const DATE = /\b20\d\d-\d\d-\d\d\b/;
const PINNED = /tier: heavy|oxlint|eslint|^!|license|copyright|@ts-|@(?:type|typedef|param|returns?|template|property|callback|import)\b|^global |noqa|type: ignore/i;
const HARD = [[NARRATE, 'narrates history (a PR, a date, a round, a person, what it used to be): put it in the PR body'],
  [DATE, 'a date: put it in the PR body'], [CODE, 'commented-out code: delete it, git keeps it']];
const SCOPE = /^(core|kit|release|styles\/stick-man|tools|test|tmv\/episode|\.githooks)\//;
const SKIP = /(^|\/)(fixtures|golden|vendor|node_modules)\/|\.min\./;
const REPORTS = '.reviews/comments';
export const SICKO = 'pstack:comment-sicko';

const lang = f => /\.(m?js|cjs|m?ts)$/.test(f) || /^\.githooks\/[^.]+$/.test(f) ? 'js' : /\.(py|sh)$/.test(f) ? 'hash' : null;

export function scan(src, kind) {
  const out = new Map();
  let block = false, tpl = false;
  src.split('\n').forEach((line, n) => {
    const parts = [];
    let q = tpl ? '`' : null;
    for (let i = 0; i < line.length; i++) {
      if (block) {
        const end = line.indexOf('*/', i);
        parts.push(line.slice(i, end < 0 ? line.length : end));
        if (end < 0) break;
        block = false; i = end + 1; continue;
      }
      const c = line[i];
      if (c === '\\') { i++; continue; }
      if (q) { if (c === q) q = null; continue; }
      if (c === '"' || c === "'" || (kind === 'js' && c === '`')) { q = c; continue; }
      if (kind === 'hash' && c === '#' && (i === 0 || /\s/.test(line[i - 1]))) { parts.push(line.slice(i + 1)); break; }
      if (kind === 'js' && c === '/' && line[i + 1] === '/') { parts.push(line.slice(i + 2)); break; }
      if (kind === 'js' && c === '/' && line[i + 1] === '*') { block = true; i++; }
    }
    tpl = q === '`';
    const body = parts.map(p => p.trim().replace(/^\*+\s*/, '').trim()).filter(Boolean).join(' ');
    if (body) out.set(n + 1, body);
  });
  return out;
}

const git = (root, ...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'pipe'] });

function addedLines(root, base) {
  const added = new Map();
  let file = null, n = 0;
  for (const l of git(root, 'diff', '--unified=0', '--no-color', '--no-ext-diff', `${base}...HEAD`).split('\n')) {
    if (l.startsWith('+++ ')) { file = l.startsWith('+++ b/') ? l.slice(6) : null; continue; }
    const h = /^@@ -\S+ \+(\d+)(?:,\d+)? @@/.exec(l);
    if (h) { n = Number(h[1]); continue; }
    if (file && l.startsWith('+')) { if (!added.has(file)) added.set(file, []); added.get(file).push(n++); }
  }
  return added;
}

export function newComments(root, base) {
  const lines = [];
  for (const [file, nums] of addedLines(root, base)) {
    const kind = lang(file);
    if (!kind || !SCOPE.test(file) || SKIP.test(file)) continue;
    const found = scan(git(root, 'show', `HEAD:${file}`), kind);
    for (const line of nums) if (found.has(line) && !PINNED.test(found.get(line))) lines.push({ file, line, text: found.get(line) });
  }
  const hard = lines.flatMap(c => HARD.filter(([re]) => re.test(c.text)).slice(0, 1).map(([, why]) => ({ ...c, why })));
  const keep = lines.filter(c => !hard.some(h => h.file === c.file && h.line === c.line));
  const id = crypto.createHash('sha256').update(JSON.stringify(keep.map(c => [c.file, c.text]).sort())).digest('hex').slice(0, 16);
  return { id, hard, keep };
}

function readReport(root, base, id) {
  try { return { report: JSON.parse(git(root, 'show', `HEAD:${REPORTS}/${id}.json`)) }; }
  catch (e) {
    if (/does not exist|exists on disk, but not in/.test(String(e.stderr))) {
      const other = git(root, 'diff', '--name-only', '--diff-filter=AM', `${base}...HEAD`, '--', REPORTS).split('\n').filter(Boolean);
      return { missing: other.length ? `stale: ${other.join(', ')} judged other comment lines; run ${SICKO} again for ${REPORTS}/${id}.json` : null };
    }
    return { broken: `${REPORTS}/${id}.json is not JSON: ${e.message.split('\n')[0]}` };
  }
}

export function check(root, base) {
  const { id, hard, keep } = newComments(root, base);
  const out = hard.map(c => `${c.file}:${c.line}: "${c.text}" ${c.why}`);
  if (!keep.length) return { id, problems: out };
  const { report: r, missing, broken } = readReport(root, base, id);
  if (broken) return { id, problems: [...out, broken] };
  if (!r) return { id, problems: [...out, missing || `missing: ${keep.length} new comment line(s) need ${SICKO}'s report ${REPORTS}/${id}.json (node tools/lint/comments.mjs --pending lists them)`] };
  if (r.comments !== id) out.push(`${REPORTS}/${id}.json says comments ${r.comments}, not ${id}`);
  if (r.by !== SICKO || typeof r.session !== 'string' || !r.session) out.push(`${REPORTS}/${id}.json needs by: "${SICKO}" and the session that judged it`);
  if (!Array.isArray(r.findings)) out.push(`${REPORTS}/${id}.json needs findings: [] (empty once every finding is fixed)`);
  else for (const f of r.findings) out.push(`${SICKO} finding: ${typeof f === 'string' ? f : JSON.stringify(f)} (fix the code; a workaround is never kept)`);
  for (const c of keep) {
    const k = (r.keep || []).find(k => k.file === c.file && k.text === c.text);
    const at = `${c.file}:${c.line}: "${c.text}"`;
    if (!k) { out.push(`${at} has no keep row in ${REPORTS}/${id}.json`); continue; }
    if (typeof k.why !== 'string' || !k.why.trim()) out.push(`${at}: the keep row needs a why`);
    else if (k.why.trim() === c.text) out.push(`${at}: the keep row's why restates the comment`);
    if (k.check != null) {
      if (/^~/.test(String(k.check))) out.push(`${at}: check ${k.check} must live in this repo`);
      else out.push(...pointerProblems([k.check], root).map(p => `${at}: check ${p}`));
    }
  }
  return { id, problems: out };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), at = args.indexOf('--base');
  const base = at >= 0 ? args[at + 1] : process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main';
  if (args.includes('--help')) {
    console.log(`node tools/lint/comments.mjs [--base <ref>] [--pending]
Every comment line this branch adds (vs ${base}) under core/ kit/ release/ styles/stick-man/ tools/ test/ tmv/episode/ .githooks/:
  narration, a date or commented-out code fails outright;
  any other needs a keep row in ${REPORTS}/<id>.json, written by ${SICKO} with findings: [];
  a keep row's check (path#symbol, or a test file and title) must resolve.
--pending prints the id and the lines ${SICKO} must judge.`);
    process.exit(0);
  }
  const root = git(process.cwd(), 'rev-parse', '--show-toplevel').trim();
  try { git(root, 'rev-parse', '--verify', '--quiet', `${base}^{commit}`); }
  catch { console.error(`comments: base ${base} not found (git fetch origin)`); process.exit(2); }
  if (args.includes('--pending')) { console.log(JSON.stringify(newComments(root, base), null, 1)); process.exit(0); }
  const { id, problems } = check(root, base);
  for (const p of problems) console.error(p);
  console.log(problems.length ? `comments: ${problems.length} problem(s), id ${id}` : 'comments: ok');
  process.exit(problems.length ? 1 : 0);
}
