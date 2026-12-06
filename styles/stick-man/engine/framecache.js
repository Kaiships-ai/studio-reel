// The studio's frame cache: every frame of the film drawn once, exactly (reel.frame, not fast), in idle time, and kept as two
// lossless PNGs (the 3D picture, the caption layer). Playing and scrubbing then blit a decoded frame onto two canvases laid
// over the engine's, so the pixels shown are the pixels the engine drew (lossless round trip, checked per frame at build).
// Persisted in Cache Storage under a key made of the build of the code + film files (server /api/tag), the film.json without
// its camera edits, and per frame the camera edits of the act around it: a changed file never yields an old frame.
const STORE = 'studio-frames', AHEAD = 90, BEHIND = 6;
const dec = b => createImageBitmap(b, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const hex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s)))].map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 16);

export async function frameCacheKey(film, fj) {
  const tag = (await (await fetch(`/api/tag?film=${encodeURIComponent(film)}`, { cache: 'no-cache' })).json()).tag;
  const base = JSON.parse(JSON.stringify(fj)); for (const a of base.acts) if (a.camera) delete a.camera.edit;
  return `${tag}-${await hex(JSON.stringify(base))}`;
}
// a frame's signature: the camera edits of every act whose window (+- 16 f for a dissolve) holds it
export const edSig = (fj, f) => JSON.stringify(fj.acts.map(a => a.frames[0] - 16 <= f && f <= a.frames[1] + 16 ? a.camera?.edit || 0 : 0));

export async function openFrameCache({ film, key, fj, F1, host, w, h }) {
  const store = await caches.open(STORE);
  for (const k of await store.keys()) if (!k.url.includes(`/${key}/`)) await store.delete(k);   // another build or film.json: dropped
  const url = (f, l) => new URL(`/__frames/${key}/${f}.${l}`, location.href).href;
  let z = 5; const mk = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.style.display = 'none'; c.style.zIndex = z++; host.appendChild(c); return c; };
  const cg = mk(), cc = mk(), xg = cg.getContext('2d', { alpha: false }), xc = cc.getContext('2d');
  const sig = new Map(), blobs = new Map(), bmp = new Map(), pending = new Map();   // f -> sig of the stored frame; f -> {gl, cap}; f -> {gl, cap} bitmaps; f -> decode promise
  for (const k of await store.keys()) { const U = new URL(k.url), m = /\/(\d+)\.(gl|cap)$/.exec(U.pathname); if (m && m[2] === 'gl') sig.set(+m[1], U.searchParams.get('s')); }
  const valid = f => sig.get(f) === edSig(fj, f);
  let shownF = -1, wantF = -1, ready = false;
  async function blobOf(f) {
    if (blobs.has(f)) return blobs.get(f);
    const s = encodeURIComponent(sig.get(f)), [a, b] = await Promise.all(['gl', 'cap'].map(async l => (await store.match(`${url(f, l)}?s=${s}`))?.blob()));
    if (!a || !b) { sig.delete(f); return null; } const o = { gl: a, cap: b }; blobs.set(f, o); return o;
  }
  function decode(f) {
    if (bmp.has(f)) return Promise.resolve(bmp.get(f));
    if (pending.has(f)) return pending.get(f);
    const p = (async () => { const o = valid(f) && await blobOf(f); if (!o) return null; const r = { gl: await dec(o.gl), cap: await dec(o.cap) }; bmp.set(f, r); return r; })().finally(() => pending.delete(f));
    pending.set(f, p); return p;
  }
  function prune(f) { for (const [g, r] of bmp) if (g < f - BEHIND || g > f + AHEAD) { r.gl.close(); r.cap.close(); bmp.delete(g); } }
  // frames f.. decoded ahead of the playhead (a play, a drag)
  function near(f, n = AHEAD) { prune(f); for (let g = f; g <= Math.min(F1, f + n); g++) if (valid(g) && !bmp.has(g) && !pending.has(g) && pending.size < 12) decode(g); }
  function blit(f, r) { xg.drawImage(r.gl, 0, 0); xc.clearRect(0, 0, w, h); xc.drawImage(r.cap, 0, 0); if (cg.style.display) cg.style.display = cc.style.display = ''; shownF = f; }
  const api = {
    get ready() { return ready; }, get shown() { return shownF; }, has: f => valid(f), count: () => [...sig.keys()].filter(valid).length,
    // the frame on screen if it is decoded (true); else asks for it and returns false (the caller keeps what it shows or draws live)
    show(f) { const r = bmp.get(f); near(f, 8); if (r && valid(f)) { blit(f, r); return true; } return false; },
    // show f as soon as it is decoded, however long that takes; one wish at a time (a drag asks 60 a second)
    wish(f, done) { wantF = f; decode(f).then(r => { if (r && wantF === f) { blit(f, r); done?.(f); } }); near(f, 16); },
    near,
    hide() { cg.style.display = cc.style.display = 'none'; shownF = -1; },
    drop(f0, f1) { for (let f = f0; f <= f1; f++) { sig.delete(f); blobs.delete(f); const r = bmp.get(f); if (r) { r.gl.close(); r.cap.close(); bmp.delete(f); } } if (shownF >= f0 && shownF <= f1) api.hide(); },
    get inflight() { return inflight; },
    async put(f, glCanvas, capCanvas) { inflight++; try { await put(f, glCanvas, capCanvas); } finally { inflight--; } },
    firstMissing(from) { for (let k = 0; k <= F1; k++) { const f = (from + k) % (F1 + 1); if (!valid(f)) return f; } return -1; },
  };
  let inflight = 0;
  // the engine's two canvases as drawn at f, just now: kept in memory at once, then written to Cache Storage
  async function put(f, glCanvas, capCanvas) {
    const s = edSig(fj, f), sc = document.createElement('canvas'); sc.width = w; sc.height = h; sc.getContext('2d', { alpha: false }).drawImage(glCanvas, 0, 0);
    const [a, b] = await Promise.all([new Promise(r => sc.toBlob(r, 'image/png')), new Promise(r => capCanvas.toBlob(r, 'image/png'))]);
    sig.set(f, s); blobs.set(f, { gl: a, cap: b });
    const q = encodeURIComponent(s); await Promise.all(['gl', 'cap'].map(l => store.delete(url(f, l), { ignoreSearch: true })));
    await Promise.all([store.put(`${url(f, 'gl')}?s=${q}`, new Response(a)), store.put(`${url(f, 'cap')}?s=${q}`, new Response(b))]); blobs.delete(f);
  }
  ready = true; return api;
}
