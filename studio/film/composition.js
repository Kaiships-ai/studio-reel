// HF fires `hf-seek` with the time and waits on `waitUntil`; `window.__hf.buildReady` says when the first frame is drawn.
import { loadFilm, watchFilm } from './live.js';

export function mount({ film, name, fps, last }) {
  const out = document.getElementById('out'), ctx = out.getContext('2d', { alpha: false });
  const S = window.__film = { fps, want: 0, drawn: -1, bootMs: null, error: null, t0: performance.now() };
  S.gpu = () => { const m = reel?.stage.renderer.info.memory; return { textures: m?.textures ?? 0, geometries: m?.geometries ?? 0 }; };
  let reel = null, fj = null, built = null;
  const allBuilt = () => (built ||= reel.buildAll(S.want));
  const ready = (async () => {
    fj = await loadFilm(name);
    const { boot } = await import('/styles/stick-man/engine/play.js');
    reel = await boot({ film, fj, at: 0, preview: true, width: 1080, height: 1920,
      catalog: () => import('/styles/stick-man/kit/cast/catalog.js').then(m => m.CATALOG), kit: () => import('/styles/stick-man/kit/film.js') });
    S.bootMs = Math.round(performance.now() - S.t0);
    window.parent?.postMessage({ type: 'film-ready', name }, '*');
    S.applies = [];
    S.live = watchFilm({ id: name, reel: () => ready.then(() => reel), film: fj, redraw: () => { S.drawn = -1; return show(S.want); }, log: e => S.applies.push(e) });
  })().catch(e => { S.error = String(e.stack || e); console.error(e); throw e; });
  const blit = () => {
    ctx.drawImage(reel.stage.renderer.domElement, 0, 0, 1080, 1920);
    ctx.drawImage(reel.captions.canvas, 0, 0, 1080, 1920);
  };
  async function show(f, open = false) {
    await ready;
    if (f !== S.want || f === S.drawn) return;
    if (!open) await allBuilt();
    if (!reel.has(f)) await reel.need(f);
    if (f !== S.want) return;
    if (!reel.exact(f)) {
      reel.frame(f, { fast: true }); blit(); S.drawn = -1;
      await new Promise(r => requestAnimationFrame(() => setTimeout(r)));
      if (f !== S.want || !(await reel.prepare(f)) || f !== S.want) return;
    }
    reel.frame(f); blit();
    S.drawn = f;
  }
  const tellFrame = () => window.parent?.postMessage({ type: 'film-frame', name, f: S.want }, '*');
  window.addEventListener('message', e => { if (e.data?.type === 'film-where') tellFrame(); });
  window.addEventListener('hf-seek', e => {
    S.want = Math.max(0, Math.min(last, Math.floor(e.detail.time * fps + 1e-6)));
    tellFrame();
    e.detail.waitUntil?.(show(S.want));
  });
  window.__hf = window.__hf || {};
  (window.__hf.buildReady ||= {})[name] = show(S.want, true).then(() => allBuilt());
}
