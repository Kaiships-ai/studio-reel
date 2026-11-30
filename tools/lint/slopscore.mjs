#!/usr/bin/env node
// Dev-only slop score for styles/stick-man: counts comment narration, commented-out code, empty catches and exports
// nothing references. Prints JSON. `--list <category>` prints the hits of one category.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean);
const all = git('ls-files');
const mine = all.filter((f) => f.startsWith('styles/stick-man/') && /\.(m?js)$/.test(f) && !/golden|fixtures/.test(f));
const text = new Map(all.filter((f) => /\.(m?js|html|json|md|manifest|yml|yaml)$/.test(f) || !f.includes('.')).map((f) => {
  try { return [f, readFileSync(join(root, f), 'utf8')]; } catch { return [f, '']; }
}));

const NARRATE = /^\s*\/\/.*(\bPR ?#?\d+|#\d{2,3}\b|\bKai\b|\b\d{1,2}\/(?:1[0-2]|[1-9])\b|\b(?:review|round|judge) ?\d|\bused to\b|\bno longer\b|\bpreviously\b|\bwas changed\b|\bC[12]\b)/;
const CODE = /^\s*\/\/\s*(?:const |let |var |if \(|else\b|return\b|import |for \(|while \(|[\w.$]+\(.*\);\s*$|[\w.$\[\]]+ = .*;\s*$|\}\s*$)/;
const EMPTY_CATCH = /catch\s*(?:\([\w$]*\))?\s*\{\s*\}/;
const EXPORT = /^export\s+(?:async\s+)?(?:function\*?|const|let|class)\s+([\w$]+)/;

const hits = { narration: [], commentedCode: [], emptyCatch: [], unusedExport: [] };
const pinned = /tier: heavy|oxlint|eslint|^#!|license|copyright/i;
for (const f of mine) {
  const src = text.get(f) ?? '';
  src.split('\n').forEach((line, i) => {
    const at = `${f}:${i + 1}`;
    if (/^\s*\/\//.test(line) && !pinned.test(line)) {
      if (NARRATE.test(line)) hits.narration.push(at);
      else if (CODE.test(line)) hits.commentedCode.push(at);
    }
    if (EMPTY_CATCH.test(line)) hits.emptyCatch.push(at);
    const m = EXPORT.exec(line);
    if (m) {
      const re = new RegExp(`(?<![\\w$])${m[1].replace(/\$/g, '\\$')}(?![\\w$])`, 'g');
      let n = 0;
      for (const [g, t] of text) {
        const found = t.match(re);
        if (found) n += found.length - (g === f ? 1 : 0);
        if (n) break;
      }
      if (!n) hits.unusedExport.push(`${at} ${m[1]}`);
    }
  });
}
const counts = Object.fromEntries(Object.entries(hits).map(([k, v]) => [k, v.length]));
const list = process.argv.indexOf('--list');
if (list > 0) {
  const rows = hits[process.argv[list + 1]];
  if (!rows) { console.error(`--list needs one of: ${Object.keys(hits).join(', ')}`); process.exit(2); }
  console.log(rows.join('\n'));
}
else console.log(JSON.stringify({ files: mine.length, ...counts, total: Object.values(counts).reduce((a, b) => a + b, 0) }, null, 1));
