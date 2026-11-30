// Part shapes kept for reuse (a toon hair's mass and locks take 126-394 ms to build, dressing them takes a few). An entry is
// one part's shape for one set of shape params, frozen and shared by every figure wearing it, and counted: acquire adds a
// wearer, release takes one off. A figure never disposes a cached geometry; the cache does, when it drops an entry no
// figure wears, the oldest first, past `keep` entries or past `bytes` held. A toon hair's geometry and painted shade hold
// 8.8 to 26.5 MB, the 11 styles 133.8 MB: the default budget holds them all, so a dashboard's swaps stay warm. bytes() is
// what it holds: the geometries' arrays and what a shape's lazy fields report (a hair's shade, sampled on its first paint).
// Geometries it holds carry userData.cached, so a figure's own disposal (cast.js disposeTree) leaves them alone.
import { shapeKey } from './part.js';

export class PartCache {
  constructor({ keep = 24, bytes = 160e6 } = {}) { this.keep = keep; this.budget = bytes; this.entries = new Map(); }

  acquire(P, p) {
    const key = shapeKey(P, p);
    let e = this.entries.get(key);
    if (e) this.entries.delete(key);
    else {
      const shape = P.shape(p);
      for (const g of geometriesOf(shape)) g.userData.cached = true;
      e = { shape: Object.freeze(shape), refs: 0 };
    }
    e.refs++; this.entries.set(key, e);
    this.trim();
    return { key, shape: e.shape };
  }

  release(key) { const e = this.entries.get(key); if (e && e.refs > 0) e.refs--; this.trim(); }

  refs(key) { return this.entries.get(key)?.refs ?? 0; }

  // every entry dropped and its geometries disposed: for a cache made for one figure (a bench's cold build), once that
  // figure is disposed; an entry a figure still wears is refused
  clear() {
    const worn = [...this.entries].filter(([, e]) => e.refs > 0).map(([k]) => k);
    if (worn.length) throw new Error(`PartCache.clear: still worn: ${worn.join(', ')}`);
    for (const e of this.entries.values()) for (const g of geometriesOf(e.shape)) g.dispose();
    this.entries.clear();
  }

  bytes() { let n = 0; for (const e of this.entries.values()) n += bytesOf(e.shape); return n; }

  // never throws, so acquire and release always leave the count they took or gave (engine/figure.js counts on it): a
  // dispose that throws here only keeps the GPU memory of an entry no figure wears, already out of the cache
  trim() { try { this.drop(); } catch { /* see above */ } }

  drop() {
    let held = this.bytes();
    for (const [key, e] of this.entries) {
      if (this.entries.size <= this.keep && held <= this.budget) return;
      if (e.refs === 0) { held -= bytesOf(e.shape); this.entries.delete(key); for (const g of geometriesOf(e.shape)) g.dispose(); }
    }
  }
}

// each geometry and lazy field (a function) in a shape once, however deep it sits or often it is named
function walkShape(shape, visit) {
  const seen = new Set();
  const walk = x => {
    if (!x || (typeof x !== 'object' && typeof x !== 'function') || ArrayBuffer.isView(x) || seen.has(x)) return;
    seen.add(x);
    if (typeof x === 'function' || x.isBufferGeometry) { visit(x); return; }
    for (const v of Array.isArray(x) ? x : Object.values(x)) walk(v);
  };
  walk(shape);
}
function geometriesOf(shape) { const out = []; walkShape(shape, x => x.isBufferGeometry && out.push(x)); return out; }
function bytesOf(shape) {
  let n = 0;
  walkShape(shape, x => {
    if (x.isBufferGeometry) { for (const a of Object.values(x.attributes)) n += a.array.byteLength; if (x.index) n += x.index.array.byteLength; }
    else if (typeof x.bytes === 'function') n += x.bytes();
  });
  return n;
}

export const CACHE = new PartCache();
