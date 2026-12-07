import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { trackBox } from '../studio-lib.mjs';
import { KitFail, KitStuck, filmDiff, filmDiffEx } from './pure.mjs';
export { filmDiff, filmDiffEx };

const CAP = 60000;
export const sel = t => t.sel ?? (t.v == null ? `[data-a="${t.a}"]` : `[data-a="${t.a}"][data-v="${t.v}"]`);

export async function dump(s) {
  const d = { studio: null, last: s.state.last, errors: s.pageErrors(), shot: null };
  try {
    d.studio = await s.page.evaluate(() => { const S = window.__studio; return S && { shownF: S.shownF, shownExact: S.shownExact, hidden: document.hidden, cached: S.cached, cachedMs: S.cachedMs, cacheLeft: S.cacheLeft, cacheWhy: S.cacheWhy, nedits: S.edits.length, lastEdit: S.edits.at(-1) ?? null }; });
    d.shot = path.join(s.runDir, `dump-${Date.now()}.png`); await s.page.screenshot({ path: d.shot, timeout: 5000 });
  } catch (e) { d.dumpError = String(e.message).slice(0, 200); }
  return d;
}
export async function stuck(s, what) { throw new KitStuck(what, await dump(s)); }
export async function fail(s, msg) { throw new KitFail(msg, await dump(s)); }

export async function until(s, what, fn, arg = null, { cap = CAP, polling = 50 } = {}) {
  try { return await s.page.waitForFunction(fn, arg, { timeout: Math.min(cap, CAP), polling }); } catch (e) { if (/Timeout/.test(e.message)) await stuck(s, what); throw e; }
}
const tryUntil = (s, fn, arg, cap) => s.page.waitForFunction(fn, arg, { timeout: cap, polling: 50 }).then(() => true, () => false);

export const filmNow = s => JSON.parse(fs.readFileSync(s.filmJson, 'utf8'));
const mtime = s => fs.statSync(s.filmJson, { bigint: true }).mtimeNs;
const nap = ms => new Promise(r => setTimeout(r, ms));

export async function press(s, t, o = {}) {
  const expect = o.expect ?? (t.person ? '.pbox' : sel(t)), p = s.page;
  const found = await tryUntil(s, ([sl, person, nth]) => !!(person ? document.querySelector('.pbox') : document.querySelectorAll(sl)[nth ?? 0]), [sel(t), !!t.person, t.nth ?? 0], 10000);
  if (!found) await fail(s, `press: target not found: ${JSON.stringify(t)}`);
  const hit = await p.evaluate(([sl, person, at, nth, ex]) => {
    const el = person ? document.querySelector('.pbox') : document.querySelectorAll(sl)[nth ?? 0];
    el.scrollIntoView({ block: 'center', inline: 'center' });
    const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = person ? r.top + r.height * at : r.top + r.height / 2;
    const desc = e => e ? `${e.tagName}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).join('.') : ''}[z${getComputedStyle(e).zIndex}]` : 'none';
    const top = document.elementsFromPoint(x, y)[0];
    window.__kitDown = null; window.__kitExpect = ex;
    if (!window.__kitHook) { window.__kitHook = 1; addEventListener('pointerdown', e => { window.__kitDown = { desc: desc(e.target), ok: !!e.target.closest?.(window.__kitExpect) }; }, true); }
    const fr = document.querySelector('#frame')?.getBoundingClientRect(), pw = window.__reel?.stage?.renderer?.domElement?.width;
    return { x, y, top: desc(top), hit: !!top?.closest?.(ex), k: fr && pw ? fr.width / pw : null };
  }, [sel(t), !!t.person, t.at ?? 0.5, t.nth ?? 0, expect]);
  const res = { x: Math.round(hit.x), y: Math.round(hit.y), top: hit.top, downTarget: null, hit: hit.hit };
  s.state.last = res;
  if (!hit.hit) await fail(s, `press at (${res.x},${res.y}): top ${hit.top}, expected ${expect}`);
  await p.mouse.move(hit.x, hit.y); await p.mouse.down();
  const down = await p.evaluate(() => window.__kitDown);
  res.downTarget = down?.desc ?? 'none'; res.hit = !!down?.ok;
  if (!down?.ok) { await p.mouse.up(); await fail(s, `press at (${res.x},${res.y}): top ${hit.top}, pointerdown target ${res.downTarget}, expected ${expect}`); }
  if (o.drag) {
    const k = hit.k ?? 1, [dx, dy] = o.drag.by, n = o.drag.steps ?? 8;
    await p.mouse.move(hit.x + dx * k, hit.y + dy * k, { steps: n });
  }
  await p.mouse.up();
  return res;
}

export const bonesAt = (s, f, who = null) => s.page.evaluate(([ff, w]) => {
  const o = JSON.parse(window.__dbg(ff)), r = {};
  for (const [k, a] of Object.entries(o.actors)) if (!w || w.includes(k)) r[k] = { pos: a.pos, yaw: a.yaw, head: a.head, feet: a.feet, inFrame: !!a.inFrame };
  r.cam = o.camera; return r;
}, [f, who]);

const armClock = s => s.page.evaluate(() => {
  const W = window.__w = { base: new Uint8ClampedArray(window.__composite().data), up: 0, hit: 0 };
  if (window.__wArmed) return; window.__wArmed = true;
  addEventListener('pointerup', () => { if (!window.__w || window.__w.up) return; const w = window.__w; w.up = performance.now();
    const tick = () => { if (w.hit || performance.now() - w.up > 8000) return; const d = window.__composite().data, b = w.base; let diff = false;
      for (let i = 0; i < b.length; i += 4) if (d[i] !== b[i] || d[i + 1] !== b[i + 1] || d[i + 2] !== b[i + 2]) { diff = true; break; }
      if (diff) w.hit = performance.now(); else requestAnimationFrame(tick); };
    requestAnimationFrame(tick); }, true);
});

export async function edit(s, t, o = {}) {
  const p = s.page, before = filmNow(s), m0 = mtime(s), b0 = fs.readFileSync(s.filmJson);
  const n0 = await p.evaluate(() => window.__studio.edits.length);
  let parked = null;
  if (o.rest) { await tryUntil(s, () => window.__reel.parked(window.__studio.shownF), null, 15000); await nap(1000); parked = await p.evaluate(() => window.__reel.parked(window.__studio.shownF)); }   // the user rests ~1 s: the studio parks the frame before the click
  if (o.clock) await armClock(s);
  await press(s, t, o);
  if (!await tryUntil(s, n => window.__studio.edits.length > n, n0, 15000)) await fail(s, `edit: no edit recorded after pressing ${JSON.stringify(t)}`);
  const t0 = Date.now(); let written = false;
  while (Date.now() - t0 < CAP) { if (mtime(s) !== m0 || !fs.readFileSync(s.filmJson).equals(b0)) { written = true; break; } await nap(10); }
  if (!written) await stuck(s, 'film.json written after the edit');
  await p.evaluate(() => { window.__kitStable = { h: null, t: 0 }; });
  await until(s, 'picture stable after the edit', () => { const W = window.__kitStable, d = window.__composite().data; let h = 0; for (let i = 0; i < d.length; i += 97) h = (h * 31 + d[i]) | 0;
    if (window.__reel.busy() || h !== W.h) { W.h = h; W.t = performance.now(); return false; } return performance.now() - W.t >= 300; }, null);
  const r = await p.evaluate(() => { const S = window.__studio, l = S.edits.at(-1), w = window.__w;
    return { ms: l.ms, shownMs: l.shownMs ?? null, kind: l.kind, label: l.label, exact: !!S.shownExact, f: S.shownF, reloaded: !window.__kit,
      playing: !!document.querySelector('[data-a="play"] path')?.getAttribute('d')?.startsWith('M7 4h3'), pxMs: w?.hit ? Math.round(w.hit - w.up) : null }; });
  const d = filmDiffEx(before, filmNow(s)), bones = await bonesAt(s, r.f, o.who ?? null);
  return { parked, edit: { ms: r.ms, shownMs: r.shownMs, kind: r.kind, label: r.label }, written, film: d.changes, warnings: d.warnings, bones, exactAfterEdit: r.exact, pxMs: o.clock ? r.pxMs : null, reloaded: r.reloaded, playing: r.playing, f: r.f };
}

const exactNow = s => s.page.evaluate(() => !!window.__studio.shownExact);
async function seek(s, f) {
  const p = s.page, dl = Date.now() + CAP, box = await trackBox(p);
  await p.mouse.click(box.x + box.w * (f / (s.F1 + 1)), box.y);
  for (;;) {
    const cur = await p.evaluate(() => window.__studio.shownF);
    if (cur === f) return;
    if (Date.now() > dl) await stuck(s, `playhead to f${f} (at f${cur})`);
    await p.keyboard.press(cur < f ? 'ArrowRight' : 'ArrowLeft');
    await tryUntil(s, c => window.__studio.shownF !== c, cur, 3000);
  }
}
export async function jump(s, f) {
  await seek(s, f);
  if (!await tryUntil(s, () => window.__studio.shownExact, null, CAP)) await stuck(s, `frame f${f} never exact`);
}
async function reachExact(s, f, force) {
  // a far frame can take several seconds to prepare, and a new seek drops the run: wait once, jump away and back once, then wait the whole cap
  await seek(s, f);
  if (!force && await tryUntil(s, () => window.__studio.shownExact, null, 5000)) return;
  await seek(s, f > 60 ? f - 45 : Math.min(s.F1, f + 45)); await seek(s, f);
  if (!await tryUntil(s, () => window.__studio.shownExact, null, CAP)) await stuck(s, `not exact at f${f}`);
}
const grab = s => s.page.evaluate(() => { const im = window.__composite(), d = im.data; let t = ''; for (let i = 0; i < d.length; i += 32768) t += String.fromCharCode.apply(null, new Uint8Array(d.buffer, d.byteOffset + i, Math.min(32768, d.length - i)));
  const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; c.getContext('2d').putImageData(im, 0, 0); return { b64: btoa(t), png: c.toDataURL('image/png'), w: im.width, h: im.height }; });

export async function snap(s, frames, o = {}) {
  const list = frames === 'here' ? [await s.page.evaluate(() => window.__studio.shownF)] : frames, photos = [], bones = {};
  for (const f of list) {
    if (!o.asIs) { await reachExact(s, f, !!o.reseek); if (!await exactNow(s)) await stuck(s, `not exact at f${f}`); }
    const g = await grab(s), buf = Buffer.from(g.b64, 'base64'), base = path.join(s.runDir, `f${f}${s.tag ? '-' + s.tag : ''}${o.name ? '-' + o.name : ''}`);
    fs.writeFileSync(base + '.rgba', buf); fs.writeFileSync(base + '.png', Buffer.from(g.png.split(',')[1], 'base64'));
    photos.push({ f, tag: s.tag, buf, rgba: base + '.rgba', png: base + '.png', hash: crypto.createHash('sha1').update(buf).digest('hex').slice(0, 10), w: g.w, h: g.h });
    bones[f] = await bonesAt(s, f, o.who ?? null);
  }
  return { photos, bones };
}

export function check(s, c) { const { ok, ...rest } = c; s.state.checks.push({ ...rest, pass: !!ok }); return !!ok; }
