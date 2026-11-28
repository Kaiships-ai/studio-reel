// Part shapes kept for reuse (a toon hair's mass and locks take 126-394 ms to build, dressing them takes a few). An entry is
// one part's shape for one set of shape params, frozen and shared by every figure wearing it, and counted: acquire adds a
// wearer, release takes one off. A figure never disposes a cached geometry; the cache does, when it drops an entry no
// figure wears (the oldest first, past `keep` entries). Geometries it holds carry userData.cached, so a figure's own
// disposal (cast.js disposeTree) leaves them alone.
import { shapeKey } from './part.js';

export class PartCache {
  constructor({ keep = 24 } = {}) { this.keep = keep; this.entries = new Map(); }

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

  trim() {
    for (const [key, e] of this.entries) {
      if (this.entries.size <= this.keep) return;
      if (e.refs === 0) { this.entries.delete(key); for (const g of geometriesOf(e.shape)) g.dispose(); }
    }
  }
}

function geometriesOf(shape) {
  const out = new Set(), walk = (x, depth) => {
    if (!x || typeof x !== 'object' || ArrayBuffer.isView(x) || depth > 4) return;
    if (x.isBufferGeometry) { out.add(x); return; }
    for (const v of Array.isArray(x) ? x : Object.values(x)) walk(v, depth + 1);
  };
  walk(shape, 0); return [...out];
}

export const CACHE = new PartCache();
