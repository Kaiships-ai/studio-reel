// p1q lane A3: an asset sheet of the all-out crowds and FX (a3sheet.html), headless Chrome on the GPU.
//   node films/rick-remix/tools/a3sheet.mjs --out <png> [--cells army,helmet,...] [--cell 360] [--cols 3] [--f <frame>]
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serveFiles, launchGpu } from '../../../styles/stick-man/tools/render/pageserver.mjs';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const argv = process.argv.slice(2), flag = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const out = path.resolve(flag('out', 'a3sheet.png')), qs = new URLSearchParams({ cell: flag('cell', '360'), cols: flag('cols', '3'), ...(flag('cells') ? { cells: flag('cells') } : {}), ...(flag('f') ? { f: flag('f') } : {}) });
const server = await serveFiles(REPO), browser = await launchGpu();
try {
  const page = await browser.newPage();
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log(`  ${m.text()}`); });
  page.on('pageerror', e => console.log('  pageerror', e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/films/rick-remix/tools/a3sheet.html?${qs}`);
  await page.waitForFunction(() => window.__sheet || window.__sheetError, null, { timeout: 300000, polling: 250 });
  const err = await page.evaluate(() => window.__sheetError); if (err) throw new Error(err);
  fs.writeFileSync(out, Buffer.from((await page.evaluate(() => window.__sheet)).split(',')[1], 'base64')); console.log(out);
} finally { await browser.close(); server.close(); }
