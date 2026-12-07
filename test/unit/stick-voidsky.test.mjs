// tier: heavy (~1 s)
// voidpass (tools/gates/voidpass.html, its id materials in voidid.js): the sky dome writes no depth, so a building 80 m out
// behind the stage's 70 m dome reads as built, not as sky (02/12: SH070 and SH200 counted the town past the dome as void).
// Control: the same scene with the sky writing depth (as before) reads the building's pixel as sky.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serveFiles, launchGpu } from '../../styles/stick-man/tools/render/pageserver.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

async function centre(server, browser, q) {
  const page = await browser.newPage({ viewport: { width: 16, height: 16 } });
  let err; page.on('pageerror', e => { err = e; });
  await page.goto(`http://127.0.0.1:${server.address().port}/test/fixtures/voidsky/index.html${q}`);
  await page.waitForFunction(() => window.__centre || false, null, { timeout: 30000 }).catch(e => { throw err || e; });
  return page.evaluate(() => window.__centre);
}

// CI installs playwright-core with no browser: there the test says it is skipped (never a pass); the Macs run it
const browser = await launchGpu().catch(() => null), NO_BROWSER = !browser && 'no Chromium for playwright-core here';

test('a building 80 m out behind the 70 m dome is built, not sky, the open sky beside it stays sky; control: a sky that writes depth hides it', { skip: NO_BROWSER }, async () => {
  const server = await serveFiles(ROOT);
  try {
    const now = await centre(server, browser, '');
    assert.equal(now.cls, 3, `the building behind the dome read as class ${now.cls}`);
    assert.ok(now.z < -75 && now.z > -85, `its world point is the building's face, z ${now.z}`);
    // voidpass.html reads a pixel as sky (void below +3 deg) when its alpha is under 0.5 or its class is 1
    const sky = c => c.a < 0.5 || c.cls === 1;
    assert.ok(sky(now.corner), `the open sky beside the building must stay sky, read class ${now.corner.cls}`);
    const before = await centre(server, browser, '?skyDepth=1');
    assert.ok(sky(before.corner), 'control run: the corner is sky there too');
    assert.equal(before.cls, 1, 'control: with the dome writing depth the building must read as sky');
  } finally { await browser.close(); server.close(); }
});
