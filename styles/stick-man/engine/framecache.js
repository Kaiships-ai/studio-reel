// The studio's frame cache: every frame of the film drawn once, exactly (reel.frame, not fast), in idle time, and kept as two
// lossless PNG (the 3D picture and the caption layer composited, as the studio's own composite draws them: a caption layer alone
// is not kept: its semi-transparent pixels do not survive a PNG round trip). Playing and scrubbing then blit a decoded frame onto a
// canvas laid over the engine's (lossless: the round trip is checked frame by frame against a straight play, verify studio-play).
// Persisted in Cache Storage under a key made of the build of the code + film files (server /api/tag), the film.json without
// its camera edits, and per frame the camera edits of the act around it: a changed file never yields an old frame.
const STORE = 'studio-frames', AHEAD = 90, BEHIND = 6;
// the proxy strip: one small bitmap per kept frame (PROXY_W wide, the canvas's aspect), built once per cache key in idle time, drawn
// at once while the playhead is dragged (showProxy); the exact frame follows when it is decoded. 108x192x4 = 83 kB a frame, ~170 MB for a 67 s film
const PROXY_W = 108;
const dec = b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);

export async function frameCacheKey(film, fj) {
  const tag = (await (await fetch(`/api/tag?film=${encodeURIComponent(film)}`, { cache: 'no-cache' })).json()).tag;
  const base = JSON.parse(JSON.stringify(fj)); for (const a of base.acts) { if (a.camera) delete a.camera.edit; for (const k of WORLD) delete a[k]; }   // each act's own signature (edSig) holds its camera edits and its place / light / effects
  return `${tag}-${await hex(JSON.stringify(base))}`;
}
// a frame's signature: the camera edits of every act whose window (+- 16 f for a dissolve) holds it
const WORLD = ['place', 'light', 'people', 'things', 'effects', 'beats', 'lightBase', 'lightEdit'], wsigs = new WeakMap();
// an edit changes an act's tabs in place: dropSig(act) makes its next edSig read them again (studio/people.js commit)
export const dropSig = a => wsigs.delete(a);
const wsig = a => { let s = wsigs.get(a); if (!s) { const j = JSON.stringify(WORLD.map(k => a[k] ?? 0)); let h = 5381; for (let i = 0; i < j.length; i++) h = (h * 33 ^ j.charCodeAt(i)) >>> 0; wsigs.set(a, s = h.toString(36)); } return s; };
// what the captions say and when the words come are drawn into every frame too: a line read again (word times) and a caption being typed
// (not saved yet, so not in fj) each change the signature, so a kept frame from before is never shown for them
let wordTimes = 0, typed = 0;
export const setWordTimes = rows => { let h = 5381; for (const w of rows || []) h = ((h * 33 ^ Math.round(w.t0 * 1000)) * 33 ^ Math.round(w.t1 * 1000)) >>> 0; wordTimes = h; };
export const setTypedCaptions = c => { typed = c ? JSON.stringify(c) : 0; };
export const edSig = (fj, f) => JSON.stringify(fj.acts.map(a => a.frames[0] - 16 <= f && f <= a.frames[1] + 16 ? [a.camera?.edit || 0, wsig(a)] : 0).concat([fj.acts[0]?.words?.captions || 0, wordTimes, typed]));

export async function openFrameCache({ key, fj, F1, host, w, h }) {
  const store = await caches.open(STORE);
  for (const k of await store.keys()) if (!k.url.includes(`/${key}/`)) await store.delete(k);   // another build or film.json: dropped
  const url = f => new URL(`/__frames/${key}/${f}.img`, location.href).href;
  let z = 5; const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.display = 'none'; c.style.zIndex = z++; host.appendChild(c); return c; };
  const cg = mk(), xg = cg.getContext('2d', { alpha: false });
  const PROXY_H = Math.round(PROXY_W * h / w), prx = new Map();   // f -> the small bitmap of the kept frame
  const gen = new Map(), sig = new Map(), blobs = new Map(), bmp = new Map(), pending = new Map();   // f -> sig of the stored frame; f -> {gl, cap}; f -> {gl, cap} bitmaps; f -> decode promise
  for (const k of await store.keys()) { const U = new URL(k.url), m = /\/(\d+)\.(img)$/.exec(U.pathname); if (m && m[2] === 'img') sig.set(+m[1], U.searchParams.get('s')); }
  const valid = f => sig.get(f) === edSig(fj, f);
  const doneUrl = new URL(`/__frames/${key}/done`, location.href).href;
  let shownF = -1, wantF = -1, ready = false, complete = !!(await store.match(doneUrl));   // complete: a straight pass drew every frame once
  async function blobOf(f) {
    if (blobs.has(f)) return blobs.get(f);
    const b = await (await store.match(`${url(f)}?s=${encodeURIComponent(sig.get(f))}`))?.blob();
    if (!b) { sig.delete(f); return null; } blobs.set(f, b); return b;
  }
  // the stored picture without keeping its blob in memory (the proxy pass reads every frame once)
  async function rawBlob(f) { return blobs.get(f) || (await store.match(`${url(f)}?s=${encodeURIComponent(sig.get(f))}`))?.blob(); }
  async function buildProxy(f) {
    if (prx.has(f) || !valid(f)) return;
    const g0 = gen.get(f) || 0, b = await rawBlob(f); if (!b) return;
    const r = await createImageBitmap(b, { resizeWidth: PROXY_W, resizeHeight: PROXY_H, resizeQuality: 'medium', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    if ((gen.get(f) || 0) !== g0 || prx.has(f) || !valid(f)) { r.close(); return; }
    prx.set(f, r);
  }
  function dropProxy(f) { const r = prx.get(f); if (r) { r.close(); prx.delete(f); } }
  function decode(f) {
    if (bmp.has(f)) return Promise.resolve(bmp.get(f));
    if (pending.has(f)) return pending.get(f);
    const g0 = gen.get(f) || 0;
    const p = (async () => { const o = valid(f) && await blobOf(f); if (!o) return null; const r = await dec(o); if ((gen.get(f) || 0) !== g0) { r.close(); return null; } bmp.set(f, r); return r; })().finally(() => { if (pending.get(f) === p) pending.delete(f); });
    pending.set(f, p); return p;
  }
  function prune(f) { for (const [g, r] of bmp) if (g < f - BEHIND || g > f + AHEAD) { r.close(); bmp.delete(g); } }
  // frames f.. decoded ahead of the playhead (a play, a drag)
  function near(f, n = AHEAD) { if (!complete) return; prune(f); for (let g = f; g <= Math.min(F1, f + n); g++) if (valid(g) && !bmp.has(g) && !pending.has(g) && pending.size < 12) decode(g); }
  function blit(f, r) { xg.drawImage(r, 0, 0); if (cg.style.display) cg.style.display = ''; shownF = f; }
  const api = {
    get ready() { return ready; }, get shown() { return shownF; }, get complete() { return complete; }, has: f => complete && valid(f),
    async markComplete() { await store.put(doneUrl, new Response('1')); complete = true; },
    freeze(gl, cap) { xg.drawImage(gl, 0, 0); xg.drawImage(cap, 0, 0, w, h); cg.style.display = ''; shownF = -2; },
    count: () => [...sig.keys()].filter(valid).length,
    // the frame on screen if it is decoded (true); else asks for it and returns false (the caller keeps what it shows or draws live)
    show(f) { const r = bmp.get(f); near(f, 8); if (complete && r && valid(f)) { blit(f, r); return true; } return false; },
    // show f as soon as it is decoded, however long that takes; one wish at a time (a drag asks 60 a second)
    wish(f, done) { if (!complete) return; wantF = f; decode(f).then(r => { if (r && f <= wantF && (wantF === f || f >= shownF)) { blit(f, r); done?.(f); } }); near(f, 16); },
    near,
    // the proxy: builds the small bitmap of the next kept frame that has none (false when every kept frame has one), shows it at once
    get proxyCount() { return prx.size; },
    async buildNextProxy() { for (let f = 0; f <= F1; f++) if (!prx.has(f) && valid(f)) { await buildProxy(f); return true; } return false; },
    showProxy(f) { const r = valid(f) && prx.get(f); if (!r) return false; xg.drawImage(r, 0, 0, w, h); if (cg.style.display) cg.style.display = ''; shownF = -3; return true; },
    // frames f..f+n decoded before a play starts (one after the other, at most ms): the first ticks then blit instead of drawing live
    async warm(f, n = 30, ms = 1500) { if (!complete) return; const end = performance.now() + ms; near(f); for (let g = f; g <= Math.min(F1, f + n) && performance.now() < end; g++) if (valid(g)) await decode(g); },
    hide() { cg.style.display = 'none'; shownF = -1; },
    drop(f0, f1) { for (let f = f0; f <= f1; f++) { gen.set(f, (gen.get(f) || 0) + 1); pending.delete(f); sig.delete(f); blobs.delete(f); const r = bmp.get(f); if (r) { r.close(); bmp.delete(f); } dropProxy(f); } if (shownF >= f0 && shownF <= f1) api.hide(); },
    get inflight() { return inflight; },
    async put(f, glCanvas, capCanvas) { inflight++; try { await put(f, glCanvas, capCanvas); } finally { inflight--; } },
    firstMissing(from) { for (let k = 0; k <= F1; k++) { const f = (from + k) % (F1 + 1); if (!valid(f)) return f; } return -1; },
  };
  let inflight = 0;
  // the engine's two canvases as drawn at f, just now: kept in memory at once, then written to Cache Storage
  async function put(f, glCanvas, capCanvas) {
    const s = edSig(fj, f), sc = document.createElement('canvas'); sc.width = w; sc.height = h; const x = sc.getContext('2d', { alpha: false });
    x.drawImage(glCanvas, 0, 0); x.drawImage(capCanvas, 0, 0, w, h);
    const b = await new Promise(r => sc.toBlob(r, 'image/png'));
    gen.set(f, (gen.get(f) || 0) + 1); pending.delete(f); dropProxy(f); const old = bmp.get(f); if (old) { old.close(); bmp.delete(f); }
    sig.set(f, s); blobs.set(f, b);
    createImageBitmap(sc, { resizeWidth: PROXY_W, resizeHeight: PROXY_H, resizeQuality: 'medium' }).then(r => { if (sig.get(f) === s && !prx.has(f)) prx.set(f, r); else r.close(); }, () => { });
    await store.delete(url(f), { ignoreSearch: true }); await store.put(`${url(f)}?s=${encodeURIComponent(s)}`, new Response(b)); blobs.delete(f);
  }
  ready = true; return api;
}
