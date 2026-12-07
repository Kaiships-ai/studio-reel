#!/usr/bin/env node
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
import { withLine, warm } from './runner.mjs';
import { exitCodeOf } from './pure.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)), LINES = path.join(here, 'lines');
const argv = process.argv.slice(2), ri = argv.indexOf('--runs'), runs = ri < 0 ? null : Number(argv[ri + 1]);
const names = () => fs.readdirSync(LINES).filter(f => f.endsWith('.mjs')).map(f => f.slice(0, -4)).sort((a, b) => (a === 'control' ? -1 : b === 'control' ? 1 : a.localeCompare(b)));
async function line(name) {
  const f = path.join(LINES, `${name}.mjs`);
  if (!fs.existsSync(f)) { console.error(`no line "${name}": ${names().join(' ')}`); process.exit(2); }
  const m = (await import(pathToFileURL(f).href)).default;
  return withLine(m.id, m.o, m.body, { runs });
}
const cmd = argv.find(a => !a.startsWith('--') && a !== String(runs));
if (cmd === 'warm') { await warm(); process.exit(0); }
const verdicts = [];
if (argv.includes('--all')) { for (const n of names()) verdicts.push(await line(n)); }
else if (cmd) verdicts.push(await line(cmd === 'control' ? 'control' : cmd));
else { console.error('usage: run.mjs warm | control | <line id> [--runs n] | --all'); process.exit(2); }
process.exit(exitCodeOf(verdicts));
