import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto';
import { until, stuck } from './helpers.mjs';

export const wordAt = (s, f) => s.page.evaluate(ff => {
  const ws = [...document.querySelectorAll('i[data-w]')].map(e => { const lw = e.closest('.lw'), L = parseFloat(lw.style.left), W = parseFloat(lw.style.width), n = window.__F[1] + 1;
    const a = (L + parseFloat(e.style.left) * W / 100) / 100 * n, b = a + parseFloat(e.style.width) * W / 100 / 100 * n; return { i: +e.dataset.w, a: Math.round(a), b: Math.round(b) }; });
  const c = ws.find(q => q.a <= ff && ff < q.b) || ws.reduce((x, q) => Math.abs(q.a - ff) < Math.abs(x.a - ff) ? q : x);
  return { i: c.i, start: c.a, end: c.b };
}, f);

export function actAt(film, f) { const i = film.acts.findIndex(a => a.frames[0] <= f && f <= a.frames[1]); return { index: i, label: `acts@${film.acts[i].frames[0]}`, frames: film.acts[i].frames }; }

export async function memory(s) {
  const r = await s.page.evaluate(async () => {
    const done = await Promise.race([Promise.resolve(window.__reel.settled?.()).then(() => true), new Promise(ok => setTimeout(() => ok(false), 60000))]);
    const m = window.__reel.stage.renderer.info.memory; return { done, geometries: m.geometries, textures: m.textures };
  });
  if (!r.done) await stuck(s, '__reel.settled() (background fill) did not finish');
  return { geometries: r.geometries, textures: r.textures };
}

export const chips = (s, a) => s.page.evaluate(g => { const all = [...document.querySelectorAll(`[data-a="${g}"]`)]; return { all: all.map(e => e.dataset.v), on: all.find(e => e.classList.contains('on'))?.dataset.v ?? null }; }, a);

export async function watchCards(s) {
  await until(s, 'moment card images loaded', () => { const c = [...document.querySelectorAll('.mc')]; return c.length > 0 && c.every(m => { const i = m.querySelector('img'); return i && i.complete && i.naturalWidth; }); });
  return s.page.evaluate(() => {
    const read = () => [...document.querySelectorAll('.mc')].map(m => { const im = m.querySelector('img'); if (!im || !im.complete || !im.naturalWidth) return { h: null, src: im?.currentSrc ?? null };
      const c = document.createElement('canvas'); c.width = 64; c.height = 114; const x = c.getContext('2d'); x.drawImage(im, 0, 0, 64, 114); const d = x.getImageData(0, 0, 64, 114).data; let h = 0; for (let i = 0; i < d.length; i += 3) h = (h * 31 + d[i]) | 0; return { h, src: im.currentSrc.replace(/^.*key=/, '') }; });
    const W = window.__cards = { base: read(), up: 0, changed: {}, spans: null };
    let t = 0; addEventListener('pointerup', () => { if (!W.up) W.up = performance.now(); }, true);
    t = setInterval(() => { if (!W.up) return; const now = read(); now.forEach((c, i) => { if ((c.h !== W.base[i]?.h || c.src !== W.base[i]?.src) && W.changed[i] == null) W.changed[i] = Math.round(performance.now() - W.up); }); }, 40);
    W.stop = () => clearInterval(t);
    let tt = 0; W.spans = [...document.querySelectorAll('.mc')].map(m => { const d = parseFloat(m.querySelector('.s').textContent), a = tt * 30; tt += d; return [a, tt * 30]; });
  });
}
export async function cardsAfter(s, ms) {
  await until(s, `${ms} ms of watching the moment cards`, m => window.__cards.up && performance.now() - window.__cards.up > m, ms, { cap: ms + 10000 });
  return s.page.evaluate(() => { window.__cards.stop(); return { changed: window.__cards.changed, spans: window.__cards.spans, n: window.__cards.base.length }; });
}

export const picState = s => { const dir = path.join(s.filmDir, '.studio/pics'); if (!fs.existsSync(dir)) return {}; return Object.fromEntries(fs.readdirSync(dir).map(f => [f, `${crypto.createHash('md5').update(fs.readFileSync(path.join(dir, f))).digest('hex').slice(0, 8)}:${fs.statSync(path.join(dir, f)).mtimeMs}`])); };
