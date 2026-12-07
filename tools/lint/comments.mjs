#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import { pointerProblems } from '../../styles/stick-man/tools/gates/lib/rules.mjs';

import { ensureDeps } from './deps.mjs';

ensureDeps();
const { parseSync } = await import('oxc-parser');

const NUM = String.raw`(?:\d+|two|three|four|five|six|seven|eight|nine|ten)`;
const MONTH = String.raw`(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\b\.?`;
const MAY = /\b\d{1,2}(?:st|nd|rd|th)?\s+May\b/;
const KAI = /(?<![\w/.'"`-])(?:[Kk][Aa][Ii](?![\w'"`-]|[/.]\w)|K[Aa][Ii]-)/;
const GREEK_AND = /(?<!\p{L})[κΚ][αΑ][ιΙ](?!\p{L})/gu;
const NARRATE = new RegExp([
  String.raw`\bPR ?#?\d+`, String.raw`#\d{2,4}\b`,
  String.raw`\b(?!(?<same>\d\d)\/\k<same>\b)(?:0[1-9]|[12]\d|3[01])\/(?:0[1-9]|1[0-2])\b`, String.raw`\b(?:on|since|until|till)\s+\d{1,2}\/\d{1,2}\b`, String.raw`\bfrom\s+\d{1,2}\/\d{1,2}\b(?!\s+to\b)`,
  String.raw`\b\d{1,2}(?:st|nd|rd|th)?\s+${MONTH}`, String.raw`\b${MONTH}\s+\d{1,2}\b`,
  String.raw`\b(?:review|round|judge)\s*${NUM}\b(?!\s+of\b)`, String.raw`\b(?:used to be|(?:we|it|this|that|they|which) used to)\b`,
  String.raw`\bno longer\b(?!\s+than)`, String.raw`\bpreviously\b`, String.raw`\bwas changed\b`, String.raw`\bC[12](?:\/C[12])?\b(?=\s*(?:[:,)]|$))`,
].join('|'), 'i');
export const CODE = /^\s*(?:const |let |var |if \(|else\b|return\b|import |for \(|while \(|[\w.$]+\(.*\);\s*$|[\w.$\[\]]+ = .*;\s*$|\}\s*$)/;
const DATE = /\b20\d\d-\d\d-\d\d\b/;
const LOOKALIKE = Object.fromEntries([...'аеорсхуіјкмнтвАЕОРСХУІЈКМНТВΑΒΕΗΙΚΜΝΟΡΤΧΥΖαιοκρ'].map((c, i) => [c, 'aeopcxyijkmhtbAEOPCXYIJKMHTBABEHIKMNOPTXYZaiokp'[i]]));
export const fold = s => s.normalize('NFKC').replace(GREEK_AND, ' ').replace(/[\u00AD\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, '')
  .replace(/[\u0370-\u04FF]/g, c => LOOKALIKE[c] ?? c).replace(/\b[a-z][\w+.-]*:\/\/\S+/gi, ' ');
export const narrates = s => { const t = fold(s); return NARRATE.test(t) || MAY.test(t) || KAI.test(t); };
const PINNED = /^tier: heavy(?: \(~\d+(?:\.\d+)? s\))?$|^!|license|copyright|^@ts-check$|^@(?:type|typedef|param|returns?|template|property|callback|import)\b|^global /i;
const HARD = [[narrates, 'narrates history (a PR, a date, a round, a person, what it used to be): put it in the PR body'],
  [s => DATE.test(fold(s)), 'a date: put it in the PR body'], [s => CODE.test(s), 'commented-out code: delete it, git keeps it']];
const SKIP = /(^|\/)(fixtures|golden|vendor|node_modules)\/|\.min\.|^styles\/(?!stick-man\/)/;
const REPORTS = '.reviews/comments';
export const SICKO = 'pstack:comment-sicko';

const lang = f => /\.(?:[cm]?[jt]s|[jt]sx)$/.test(f) || /^\.githooks\/[^.]+$/.test(f) ? 'js'
  : /\.(?:py|sh|ya?ml)$/.test(f) ? 'hash' : /\.css$/.test(f) ? 'css' : /\.html?$/.test(f) ? 'html' : null;

function put(out, line, text) {
  text.split('\n').forEach((t, k) => {
    const body = t.trim().replace(/^\*+\s*/, '').trim();
    if (body) out.set(line + k, out.has(line + k) ? `${out.get(line + k)} ${body}` : body);
  });
}

const lineOf = (src, off) => src.slice(0, off).split('\n').length;

function quoted(src, kind, out, first) {
  let block = false, q = null;
  src.split('\n').forEach((line, n) => {
    for (let i = 0; i < line.length; i++) {
      if (block) {
        const end = line.indexOf('*/', i);
        put(out, first + n, line.slice(i, end < 0 ? line.length : end));
        if (end < 0) break;
        block = false; i = end + 1; continue;
      }
      const c = line[i];
      if (c === '\\') { i++; continue; }
      if (q) { if (c === q) q = null; continue; }
      if (c === '"' || c === "'") { q = c; continue; }
      if (kind === 'hash' && c === '#' && (i === 0 || /\s/.test(line[i - 1]))) { put(out, first + n, line.slice(i + 1)); break; }
      if (kind === 'css' && c === '/' && line[i + 1] === '*') { block = true; i++; }
    }
    q = null;
  });
}

function script(src, file, out, first, label = file) {
  const { comments, errors, program } = parseSync(/\.[cm]?[jt]sx?$/.test(file) ? file : `${file}.mjs`, src);
  if (errors.length) throw new Error(`cannot parse ${label}: ${errors[0].message}`);
  for (const c of comments) if (c.start !== program.hashbang?.start) put(out, first + lineOf(src, c.start) - 1, c.value);
}

export function scan(src, kind, file = 'x.mjs') {
  const out = new Map();
  if (kind === 'js') script(src, file, out, 1);
  else if (kind !== 'html') quoted(src, kind, out, 1);
  else for (const m of src.matchAll(/<!--([\s\S]*?)-->|<script\b([^>]*)>([\s\S]*?)<\/script\s*>|<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)) {
    const at = lineOf(src, m.index);
    if (m[1] != null) put(out, at, m[1]);
    else if (m[3] != null && !/type=["']?(?:application\/(?:ld\+)?json|importmap|text\/(?!javascript))/i.test(m[2])) script(m[3], 'x.mjs', out, lineOf(src, m.index + m[0].indexOf('>') + 1), file);
    else if (m[4] != null) quoted(m[4], 'css', out, lineOf(src, m.index + m[0].indexOf('>') + 1));
  }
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

const idOf = keep => crypto.createHash('sha256').update(JSON.stringify(keep.map(c => [c.file, c.text]).sort())).digest('hex').slice(0, 16);

function reports(root) {
  const out = new Map(), problems = [];
  for (const name of git(root, 'ls-tree', '--name-only', 'HEAD', `${REPORTS}/`).split('\n').filter(f => f.endsWith('.json'))) {
    const id = name.slice(REPORTS.length + 1, -5);
    try { out.set(id, JSON.parse(git(root, 'show', `HEAD:${name}`))); } catch (e) { problems.push(`${name} is not JSON: ${e.message.split('\n')[0]}`); }
  }
  return { out, problems };
}
const checkProblems = (check, root) => { try { return pointerProblems([check], root); } catch (e) { return [`${check} cannot be read: ${e.code || e.message}`]; } };
const liveCheck = (k, root) => k.check == null || (!/^~/.test(String(k.check)) && !checkProblems(k.check, root).length);
const sound = (id, r, k, text, root) => r.comments === id && r.by === SICKO && typeof r.session === 'string' && !!r.session && Array.isArray(r.findings) && !r.findings.length
  && typeof k.why === 'string' && !!k.why.trim() && k.why.trim() !== text && liveCheck(k, root);
const judgedBy = (all, c, root) => {
  const hits = [...all].flatMap(([id, r]) => (r.keep || []).filter(k => k.file === c.file && k.text === c.text).map(k => ({ id, r, k })));
  return hits.find(h => sound(h.id, h.r, h.k, c.text, root)) ?? hits[0] ?? null;
};

export function newComments(root, base) {
  const lines = [], bad = [];
  for (const [file, nums] of addedLines(root, base)) {
    const kind = lang(file);
    if (!kind || SKIP.test(file)) continue;
    let found;
    try { found = scan(git(root, 'show', `HEAD:${file}`), kind, file); } catch (e) { bad.push(e.message.split('\n')[0]); continue; }
    for (const line of nums) if (found.has(line) && !PINNED.test(found.get(line))) lines.push({ file, line, text: found.get(line) });
  }
  const hard = lines.flatMap(c => HARD.filter(([bad]) => bad(c.text)).slice(0, 1).map(([, why]) => ({ ...c, why })));
  const all = lines.filter(c => !hard.some(h => h.file === c.file && h.line === c.line));
  const { out: known, problems } = reports(root);
  const keep = all.filter(c => !judgedBy(known, c, root));
  return { id: idOf(keep), hard, keep, covered: all.filter(c => judgedBy(known, c, root)), bad: [...bad, ...problems] };
}

export function defaultBase(env = process.env) {
  if (env.GITHUB_EVENT_NAME === 'merge_group' && env.GITHUB_EVENT_PATH) {
    try {
      const sha = JSON.parse(fs.readFileSync(env.GITHUB_EVENT_PATH, 'utf8')).merge_group?.base_sha;
      if (/^[0-9a-f]{40}$/.test(sha || '')) return sha;
    } catch { }
  }
  return env.GITHUB_BASE_REF ? `origin/${env.GITHUB_BASE_REF}` : 'origin/main';
}

export function check(root, base) {
  const { id, hard, keep, covered, bad } = newComments(root, base);
  const out = [...bad, ...hard.map(c => `${c.file}:${c.line}: "${c.text}" ${c.why}`)];
  if (keep.length) out.push(`missing: ${keep.length} new comment line(s) no report under ${REPORTS} judges; they need ${SICKO}'s report ${REPORTS}/${id}.json (node tools/lint/comments.mjs --pending lists them), or delete those lines:`,
    ...keep.map(c => `  ${c.file}:${c.line}: "${c.text}"`));
  const { out: known } = reports(root), seen = new Set();
  for (const c of covered) {
    const { id: rid, r, k } = judgedBy(known, c, root), file = `${REPORTS}/${rid}.json`;
    if (!seen.has(rid)) {
      seen.add(rid);
      if (r.comments !== rid) out.push(`${file} says comments ${r.comments}, not ${rid}`);
      if (r.by !== SICKO || typeof r.session !== 'string' || !r.session) out.push(`${file} needs by: "${SICKO}" and the session that judged it`);
      if (!Array.isArray(r.findings)) out.push(`${file} needs findings: [] (empty once every finding is fixed)`);
      else for (const f of r.findings) out.push(`${SICKO} finding: ${typeof f === 'string' ? f : JSON.stringify(f)} (fix the code; a workaround is never kept)`);
    }
    const at = `${c.file}:${c.line}: "${c.text}"`;
    if (typeof k.why !== 'string' || !k.why.trim()) out.push(`${at}: the keep row needs a why`);
    else if (k.why.trim() === c.text) out.push(`${at}: the keep row's why restates the comment`);
    if (k.check != null) {
      if (/^~/.test(String(k.check))) out.push(`${at}: check ${k.check} must live in this repo`);
      else out.push(...checkProblems(k.check, root).map(p => `${at}: check ${p}`));
    }
  }
  return { id, problems: out };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), at = args.indexOf('--base');
  const base = at >= 0 ? args[at + 1] : defaultBase();
  if (args.includes('--help')) {
    console.log(`node tools/lint/comments.mjs [--base <ref>] [--pending]
Every comment line this branch adds (vs ${base}) in js/ts/jsx/tsx (oxc-parser), py, sh, yml, css and html
(<!-- -->, <script>, <style>), outside fixtures/, golden/, vendor/ and the styles other than stick-man:
  narration, a date or commented-out code fails outright;
  any other needs a keep row, for that file and text, in some report under ${REPORTS}/ (one judged earlier counts), written by ${SICKO} with findings: [];
  a keep row's check (path#symbol, or a test file and title) must resolve.
--pending prints the id and the lines no report judges yet, which ${SICKO} must judge.`);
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
