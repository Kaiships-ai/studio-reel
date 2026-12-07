// tier: heavy (~1 s)
// The kit's smoke puff (kit/fx/allout-smoke.js) and flame (kit/fx/allout-fire.js) shaders drop a NaN fragment themselves
// (02/12: the Mac Pro's GPU turned a NaN puff into black blocks at f1423, f1789). Rendered on the GPU: with a NaN opacity no
// NaN reaches the target; control: the same shaders without their guard line write NaN.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveFiles, launchGpu } from '../../styles/stick-man/tools/render/pageserver.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// CI installs playwright-core with no browser: there the test says it is skipped (never a pass); the Macs run it
const browser = await launchGpu().catch(() => null), NO_BROWSER = !browser && 'no Chromium for playwright-core here';

async function fx(server, q) {
  const page = await browser.newPage({ viewport: { width: 8, height: 8 } }); let err; page.on('pageerror', e => { err = e; });
  await page.goto(`http://127.0.0.1:${server.address().port}/test/fixtures/fxnan/index.html${q}`);
  await page.waitForFunction(() => window.__fx || false, null, { timeout: 30000 }).catch(e => { throw err || e; });
  return page.evaluate(() => window.__fx);
}

test('a NaN puff or flame fragment never reaches the frame; control: without the guard it does', { skip: NO_BROWSER }, async () => {
  const server = await serveFiles(ROOT);
  try {
    const now = await fx(server, '');
    for (const k of ['puff', 'flame']) assert.equal(now[k].nan, false, `${k}: a NaN reached the target`);
    const bare = await fx(server, '?bare=1');
    for (const k of ['puff', 'flame']) assert.equal(bare[k].nan, true, `control: the ${k} without its guard must write NaN (else this GPU makes no NaN and the test proves nothing)`);
  } finally { await browser?.close(); server.close(); }
});
