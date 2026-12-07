#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const LINES_DIR = '.claude/skills/verify/kit/lines';
const RULES = [
  [/\bwaitForTimeout\b/, 'waitForTimeout: wait for a condition with a helper (edit, snap, jump, until), never a fixed sleep'],
  [/\bsetTimeout\b/, 'setTimeout: wait for a condition with a helper (edit, snap, jump, until), never a fixed sleep'],
  [/\.mouse\b/, 'raw mouse: use press or edit (they hit-test and record the real pointerdown target)'],
  [/\.keyboard\b/, 'raw keyboard: add the key to kit/helpers.mjs once, then call that'],
];
export function violations(src) {
  const out = [];
  src.split('\n').forEach((text, i) => { const code = text.replace(/\/\/.*$/, ''); for (const [re, rule] of RULES) if (re.test(code)) out.push({ line: i + 1, rule }); });
  return out;
}
export function check(root) {
  const dir = path.join(root, LINES_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).filter(f => f.endsWith('.mjs')).flatMap(f => violations(fs.readFileSync(path.join(dir, f), 'utf8')).map(v => ({ file: `${LINES_DIR}/${f}`, ...v })));
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..'), bad = check(root);
  for (const b of bad) console.error(`${b.file}:${b.line}  ${b.rule}`);
  process.exit(bad.length ? 1 : 0);
}
