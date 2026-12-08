#!/usr/bin/env node
import { cpSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { startServer } from '../server.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const args = process.argv.slice(2);
const port = args.includes('--port') ? +args[args.indexOf('--port') + 1] : 5196;
const copy = join(ROOT, 'films', `panel-gate-${process.pid}`);
cpSync(join(ROOT, 'films/bulls-allout'), copy, { recursive: true });
const filmJson = join(copy, 'film.json'), power = () => JSON.parse(readFileSync(filmJson, 'utf8')).acts[0].light.light.power;

const TEN = [['camera', 'Camera'], ['world', 'World'], ['people', 'People'], ['things', 'Things'], ['words', 'Words'], ['sound', 'Sound'], ['check', 'Check'], ['make', 'Make'], ['history', 'History'], ['feedback', 'Feedback']];
const TEST_PANEL = `export const panels = [{ id: 'gate', title: 'Gate', mount(el, host) {
  el.innerHTML = '<input id="g-power" type="number" step="0.1"><button id="g-set">set</button><button id="g-bump">bump</button><button id="g-seek">seek</button><button id="g-outfit">outfit</button>';
  window.__gateHost = host; window.__gateReady = 0; host.onPreviewReady(() => { window.__gateReady++; });
  const q = s => el.querySelector(s);
  const load = async () => { q('#g-power').value = JSON.parse(await host.readFile('film.json')).acts[0].light.light.power; };
  const set = fn => host.edit('Gate: light power', { 'film.json': before => { const f = JSON.parse(before); f.acts[0].light.light.power = fn(f.acts[0].light.light.power); return JSON.stringify(f); } }).then(load);
  q('#g-set').onclick = () => set(() => 3);
  q('#g-bump').onclick = () => set(v => Math.round((v + 0.5) * 100) / 100);
  q('#g-outfit').onclick = () => host.edit('Gate: outfit', { 'film.json': before => { const f = JSON.parse(before), c = f.acts[0].people.cast.you; c.costume = [c.costume[0] === 'sweater:navy' ? 'sweater:sand' : 'sweater:navy']; return JSON.stringify(f); } });
  q('#g-seek').onclick = () => { host.seek(300); window.__gateFrame = host.frame(); };
  const off = host.onFilesRestored(paths => { if (paths.includes('film.json')) load(); });
  load();
  return () => off();
} }, ${TEN.map(([id, title]) => `{ id: '${id}', title: '${title}', mount(el) { el.innerHTML = '<p id="dummy-${id}">${title}</p>'; } }`).join(', ')}, { id: 'gate-left', title: 'GateLeft', zone: 'left', mount(el) { el.innerHTML = '<p id="gl">left</p>'; } }];`;

const checks = [], check = (name, ok, got) => { checks.push({ name, ok, got }); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${ok ? '' : ` (got ${JSON.stringify(got)})`}`); };
const s = await startServer(copy, { port, build: true });
const indexFile = join(copy, 'index.html');
writeFileSync(indexFile, readFileSync(indexFile, 'utf8').replace(/(<div id="root"[^>]*data-composition-id[^>]*>)/, '$1<div id="chip-x" class="clip lane-chip" data-start="1" data-duration="0.5" data-track-index="9" data-label="x" data-lane="sound" data-id="x" data-sound="a/b.wav"></div>'));
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
try {
  const pg = await (await b.newContext({ viewport: { width: 1800, height: 1000 } })).newPage();
  const errors = [];
  const consoleErrors = [];
  pg.on('console', m => { if (m.type() === 'error' && /live apply failed/.test(m.text())) consoleErrors.push(m.text().slice(0, 200)); });
  pg.on('pageerror', e => errors.push(String(e).slice(0, 200)));
  await pg.route(/posthog/, r => r.abort());
  await pg.route('**/film/panels/index.js', r => r.fulfill({ contentType: 'text/javascript', body: TEST_PANEL }));
  await pg.goto(s.url);
  await pg.waitForSelector('.hf-dock-tab-label', { timeout: 60000 });
  const tab = pg.locator('.hf-dock-tab-label', { hasText: /^Gate$/ });
  check('the Gate tab is in the dock', await tab.count() === 1, await tab.count());
  await tab.first().click({ timeout: 5000 }).then(() => check('the Gate tab is clickable (own column, not clipped)', true), e => check('the Gate tab is clickable (own column, not clipped)', false, String(e).slice(0, 120)));
  await pg.waitForSelector('#g-power', { timeout: 10000 });
  for (let i = 0; i < 100; i++) { const d = await Promise.all(pg.frames().map(f => f.evaluate(() => window.__film?.drawn).catch(() => undefined))); if (d.some(v => v !== undefined && v !== null)) break; await pg.waitForTimeout(100); }
  for (let i = 0, last = ''; i < 50; i++) { const now = JSON.stringify(await pg.locator('.hf-dock-tab-label').evaluateAll(l => l.map(x => x.getBoundingClientRect().x))); if (now === last) break; last = now; await pg.waitForTimeout(400); }
  await pg.waitForFunction(() => window.__gateReady > 0, null, { timeout: 30000 }).catch(() => {});
  const readyNow = await pg.evaluate(() => { let n = 0; window.__gateHost.onPreviewReady(() => n++); return [window.__gateReady, n]; });
  check('host.onPreviewReady fires once when the preview is ready, and at once for a later callback', readyNow[0] === 1 && readyNow[1] === 1, readyNow);
  const stalls = await pg.evaluate(() => new Promise(done => { let last = performance.now(), calm = 0, worst = 0; const t0 = last; const tick = now => { const d = now - last; last = now; worst = Math.max(worst, d); calm = d < 60 ? calm + 1 : 0; if (calm >= 30 || now - t0 > 20000) done(Math.round(worst)); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
  console.log(`  page main thread calm after the load (worst frame ${stalls} ms)`);
  for (const [id, title] of TEN) {
    const t0 = Date.now(), label = pg.locator('.hf-dock-tab-label', { hasText: new RegExp(`^${title}$`) });
    await label.first().click({ timeout: 2000 }).then(async () => { const ms = Date.now() - t0; check(`the ${title} tab label is clickable within 2 s (${ms} ms)`, ms < 2000 && await pg.locator(`#dummy-${id}`).waitFor({ state: 'visible', timeout: 2000 }).then(() => true, () => false), ms); }, async e => check(`the ${title} tab label is clickable within 2 s`, false, { err: String(e).slice(0, 300), groups: await pg.locator('.dv-groupview').evaluateAll(l => l.map(x => [Math.round(x.getBoundingClientRect().x), Math.round(x.getBoundingClientRect().width)])), boxes: await pg.locator('.hf-dock-tab-label').evaluateAll(l => l.map(x => [x.textContent, Math.round(x.getBoundingClientRect().x), Math.round(x.getBoundingClientRect().width)])) }));
  }
  const chip = pg.locator('[data-lane="sound"][data-id="x"]');
  await chip.first().waitFor({ state: 'attached', timeout: 15000 }).catch(() => {});
  check('a composition chip data-lane=sound data-id=x shows as a host timeline element carrying data-lane, data-id, data-sound', await chip.count() >= 1 && await chip.first().getAttribute('data-sound') === 'a/b.wav', await chip.count());
  const leftTab = pg.locator('.hf-dock-tab-label', { hasText: 'GateLeft' });
  await leftTab.first().click({ timeout: 5000 }).catch(() => {});
  const leftBox = await pg.locator('#gl').boundingBox(), compBox = await pg.locator('.hf-dock-tab-label', { hasText: 'Compositions' }).first().boundingBox();
  check('the left-zone panel renders in the left group (left of the preview, with Compositions)', !!leftBox && !!compBox && leftBox.x < 900 && Math.abs(leftBox.x - compBox.x) < 500, { leftBox, compBox });
  await tab.first().click();
  const start = power();
  await pg.waitForFunction(v => Number(document.querySelector('#g-power')?.value) === v, start, { timeout: 5000 }).catch(() => {});
  check('the panel reads film.json through the host', Number(await pg.inputValue('#g-power')) === start, await pg.inputValue('#g-power'));
  await pg.click('#g-seek'); await pg.waitForTimeout(1500);
  check('host.seek(300) then host.frame() === 300', await pg.evaluate(() => window.__gateFrame) === 300, await pg.evaluate(() => window.__gateFrame));
  let want = null; for (const f of pg.frames()) { const w = await f.evaluate(() => window.__film ? window.__film.want : undefined).catch(() => undefined); if (w !== undefined) want = w; }
  check("the preview's __film.want === 300", want === 300, want);
  const film = () => Promise.all(pg.frames().map(f => f.evaluate(() => window.__film && { want: window.__film.want, drawn: window.__film.drawn, error: window.__film.error }).catch(() => null))).then(r => r.find(Boolean));
  let st = null; for (let i = 0; i < 300; i++) { st = await film(); if (st?.drawn === 300) break; await pg.waitForTimeout(100); }
  check('frame 300 is drawn (act 1 poses a hand kind that act 2 registers)', st?.drawn === 300 && !st.error, st);
  const fpsOf = await Promise.all(pg.frames().map(f => f.evaluate(() => window.__film?.fps).catch(() => undefined))).then(r => r.find(Boolean) ?? 30);
  const t900 = await pg.evaluate(async fps => { const find = r => r.querySelector('hyperframes-player') || [...r.querySelectorAll('*')].map(e => e.shadowRoot && find(e.shadowRoot)).find(Boolean);
    const player = find(document); player.seek(900 / fps); const t0 = performance.now();
    while (performance.now() - t0 < 500) { if (window.__gateHost.frame() === 900) return Math.round(performance.now() - t0); await new Promise(r => setTimeout(r, 10)); }
    return -window.__gateHost.frame(); }, fpsOf);
  check('seek the player element to frame 900: host.frame() === 900 within 500 ms', t900 >= 0, t900 < 0 ? `host.frame() was ${-t900}` : t900);
  console.log(`  host.frame() followed the seek in ${t900} ms`);
  await pg.evaluate(() => { const find = r => r.querySelector('hyperframes-player') || [...r.querySelectorAll('*')].map(e => e.shadowRoot && find(e.shadowRoot)).find(Boolean); find(document).seek(0); });
  for (let i = 0; i < 100 && (await film())?.drawn !== 0; i++) await pg.waitForTimeout(100);
  await pg.click('#g-set'); await pg.waitForTimeout(1500);
  check('edit writes film.json on disk (3)', power() === 3, power());
  const previewShot = async () => { const box = await pg.locator('iframe').first().boundingBox(); return pg.screenshot({ clip: box }); };
  const mark = () => Promise.all(pg.frames().map(f => f.evaluate(() => { if (window.__film) { window.__film.keep = 'same-document'; return true; } return false; }).catch(() => false))).then(r => r.some(Boolean));
  await pg.mouse.click(900, 500); await pg.waitForTimeout(700);
  const marked = await mark(), before = await previewShot();
  await pg.click('#g-bump'); await pg.waitForTimeout(1500);
  check('second edit (3.5)', power() === 3.5, power());
  await pg.mouse.click(900, 500); // HF skips Z / Shift+Z while a typing target has focus
  await pg.keyboard.press('Meta+z'); await pg.waitForTimeout(2000);
  check('Z undoes the last edit on disk (3)', power() === 3, power());
  const survived = await Promise.all(pg.frames().map(f => f.evaluate(() => window.__film?.keep).catch(() => undefined))).then(r => r.includes('same-document'));
  check('Z did not reload the preview (same document, __film survives)', marked && survived, { marked, survived });
  const after = await previewShot();
  if (process.env.GATE_SHOTS) { writeFileSync(`${process.env.GATE_SHOTS}/before.png`, before); writeFileSync(`${process.env.GATE_SHOTS}/after.png`, after); }
  const meanDiff = await pg.evaluate(async ([a, b]) => {
    const px = async u => { const im = new Image(); im.src = u; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, c.width, c.height).data; };
    const [A, B] = [await px(a), await px(b)]; let sum = 0; for (let i = 0; i < A.length; i++) sum += Math.abs(A[i] - B[i]); return sum / A.length;
  }, [before, after].map(b => `data:image/png;base64,${b.toString('base64')}`));
  check('after Z the preview picture matches the state before the edit (mean pixel difference under 1 of 255)', meanDiff < 1, meanDiff);
  check('the panel redraws after Z', Number(await pg.inputValue('#g-power')) === 3, await pg.inputValue('#g-power'));
  await pg.keyboard.press('Meta+z'); await pg.waitForTimeout(2000);
  check('Z again restores the start value', power() === start, power());
  await pg.keyboard.press('Meta+Shift+z'); await pg.waitForTimeout(2000);
  check('Shift+Z redoes (3)', power() === 3, power());
  st = await film();
  const applies = () => Promise.all(pg.frames().map(f => f.evaluate(() => window.__film?.applies).catch(() => null))).then(r => r.find(Boolean) ?? []);
  const gpu = () => Promise.all(pg.frames().map(f => f.evaluate(() => window.__film?.gpu?.()).catch(() => null))).then(r => r.find(Boolean));
  const edit = async (button = '#g-bump') => { const n = (await applies()).length; await pg.click(button); for (let i = 0; i < 100 && (await applies()).length === n; i++) await pg.waitForTimeout(100); };
  await edit();
  const g0 = await gpu();
  for (let i = 0; i < 10; i++) await edit();
  const g1 = await gpu(), last = (await applies()).filter(a => a.kind === 'acts').slice(-10);
  check('10 light edits: the GPU textures and geometries do not grow', g1.textures === g0.textures && g1.geometries === g0.geometries, { before: g0, after: g1 });
  console.log(`  gpu after 10 edits: textures ${g0.textures} -> ${g1.textures}, geometries ${g0.geometries} -> ${g1.geometries}`);
  const med = k => last.map(a => a[k]).sort((a, b) => a - b)[Math.floor(last.length / 2)];
  check('an edit redraws without waiting on a cold build (redraw median under 300 ms)', last.length > 0 && med('redrawMs') < 300, last.map(a => [a.rebuildMs, a.redrawMs]));
  console.log(`  per edit (median of ${last.length}): rebuild ${med('rebuildMs')} ms, redraw ${med('redrawMs')} ms, total ${med('ms')} ms`);
  const outfits = []; for (let i = 0; i < 5; i++) { await edit('#g-outfit'); outfits.push((await applies()).at(-1)); }
  const medOf = k => outfits.map(a => a[k]).sort((a, b) => a - b)[2];
  check('an outfit edit shows in under 1000 ms (spec E3: median apply)', outfits.every(a => a.kind === 'acts') && medOf('ms') < 1000, outfits.map(a => [a.rebuildMs, a.redrawMs, a.ms]));
  console.log(`  per outfit edit (median of 5): rebuild ${medOf('rebuildMs')} ms, redraw ${medOf('redrawMs')} ms, total ${medOf('ms')} ms`);
  check('every edit was applied live (no apply error)', !st?.error && !consoleErrors.length, { st, consoleErrors });
  check('no page errors', errors.length === 0, errors);
} catch (e) { check('gate ran to the end', false, String(e).slice(0, 300)); }
finally { await b.close(); s.close(); rmSync(copy, { recursive: true, force: true }); }
process.exit(checks.every(c => c.ok) ? 0 : 1);
