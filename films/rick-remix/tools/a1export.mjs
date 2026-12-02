// p1q lane A1: export the outdoor props and pieces (a1export.html) as .glb into --out (headless Chrome)
//   node films/rick-remix/tools/a1export.mjs --out <dir>
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { serveFiles, launchGpu } from '../../../styles/stick-man/tools/render/pageserver.mjs';
const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const argv = process.argv.slice(2), out = path.resolve(argv[argv.indexOf('--out') + 1] || 'a1glb'); fs.mkdirSync(out, { recursive: true });
const server = await serveFiles(REPO), browser = await launchGpu();
try {
  const page = await browser.newPage(); page.on('pageerror', e => console.log('  pageerror', e.message)); page.on('console', m => { if (m.type() === 'error') console.log(' ', m.text()); });
  await page.goto(`http://127.0.0.1:${server.address().port}/films/rick-remix/tools/a1export.html`);
  await page.waitForFunction(() => window.__glb || window.__glbError, null, { timeout: 120000, polling: 250 });
  const err = await page.evaluate(() => window.__glbError); if (err) throw new Error(err);
  for (const [k, b64] of Object.entries(await page.evaluate(() => window.__glb))) { const f = path.join(out, `${k}.glb`); fs.writeFileSync(f, Buffer.from(b64, 'base64')); console.log(f, fs.statSync(f).size, 'bytes'); }
} finally { await browser.close(); server.close(); }
