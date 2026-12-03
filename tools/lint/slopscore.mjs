#!/usr/bin/env node
// Dev-only slop score for styles/stick-man: counts comment narration, commented-out code, empty catches and exports
// nothing references. Prints JSON. `--list <category>` prints the hits of one category.
import { execFileSync, spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { NARRATE, CODE } from './comments.mjs';

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28 }).split('\n').filter(Boolean);
const all = git('ls-files');
const mine = all.filter((f) => f.startsWith('styles/stick-man/') && /\.(m?js)$/.test(f) && !/golden|fixtures/.test(f));
const text = new Map(all.filter((f) => /\.(m?js|html|json|md|manifest|yml|yaml)$/.test(f) || !f.includes('.')).map((f) => {
  try { return [f, readFileSync(join(root, f), 'utf8')]; } catch { return [f, '']; }
}));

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
      else if (CODE.test(line.replace(/^\s*\/\//, ''))) hits.commentedCode.push(at);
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
else if (process.argv.includes('--ratchet')) {
  const total = Object.values(counts).reduce((a, b) => a + b, 0), MAX = 'tools/lint/slopscore.max.json';
  const base = process.env.GITHUB_BASE_REF ? `origin/${process.env.GITHUB_BASE_REF}` : 'origin/main';
  const max = JSON.parse(readFileSync(join(root, MAX), 'utf8')).total;
  const prev = spawnSync('git', ['show', `${git('merge-base', base, 'HEAD')[0]}:${MAX}`], { cwd: root, encoding: 'utf8' });
  const was = prev.status === 0 ? JSON.parse(prev.stdout).total : null;
  const bad = [
    ...(was != null && max > was ? [`${MAX} raised from ${was} to ${max}: the slop score may only go down`] : []),
    ...(total > max ? [`slop score ${total} is over ${max} (${MAX}); node tools/lint/slopscore.mjs --list <category> names the hits`] : []),
    ...(total < max ? [`slop score went down to ${total}: set total to ${total} in ${MAX} so it cannot creep back`] : []),
  ];
  for (const b of bad) console.error(`slopscore: ${b}`);
  if (!bad.length) console.log(`slopscore: ${total} (max ${max})`);
  process.exit(bad.length ? 1 : 0);
}
else console.log(JSON.stringify({ files: mine.length, ...counts, total: Object.values(counts).reduce((a, b) => a + b, 0) }, null, 1));
