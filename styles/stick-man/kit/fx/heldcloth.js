import * as THREE from 'three';
import { MAKE } from '#engine/verbs_fx.js';
import { toon } from '#engine/look.js';
import { BUILD } from '#kit/cast/handprops.js';
import { resolveProp } from '#kit/props/catalog.js';

import { markKind } from './heldcloth-marks.js';
const MARK = [];
function marker(who, side) {
  const k = markKind(who, side);
  BUILD[k] ||= () => { const g = new THREE.Group(); g.userData = { mode: 'up', grip: [0, 0, 0] }; MARK.push({ g, who, side }); return g; };
}
function handsOf(who, group) {
  const out = {};
  for (const m of MARK) {
    if (m.who !== who || !m.g.visible || !m.g.parent) continue;
    let p = m.g.parent; while (p && p !== group) p = p.parent; if (!p) continue;
    out[m.side] = m.g.getWorldPosition(new THREE.Vector3());
  }
  return out;
}

export const CLOTH = { nx: 15, ny: 11, sub: 4, iters: 12, damp: 0.985, warm: 30, floor: 0.03 };

MAKE.heldCloth = (stage, o, ctx) => {
  marker(o.who, 'l'); marker(o.who, 'r');
  const spec = resolveProp(o.prop).entry.cloth, { nx, ny, sub: SUB, iters, damp, warm, floor } = CLOTH, Wd = spec.w, Hd = spec.h, N = nx * ny;
  const geo = new THREE.PlaneGeometry(1, 1, nx - 1, ny - 1), pos = geo.attributes.position;
  const mats = spec.materials?.() || [toon(spec.rgb || [0.8, 0.1, 0.1], { rough: 0.8 })];
  const g = new THREE.Group(); g.name = `heldCloth:${o.prop}`;
  for (const m of mats) { if (!spec.materials) m.side = THREE.DoubleSide; const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; g.add(me); }
  ctx.group.add(g);
  const pin = (A, B, u) => { const p = A.clone().lerp(B, u); p.y -= (spec.sag ?? 0.05) * Math.sin(Math.PI * u); return p; };
  const flatAt = (A, B) => {
    const P = new Float32Array(N * 3), n = new THREE.Vector3().crossVectors(B.clone().sub(A), new THREE.Vector3(0, 1, 0)).normalize();
    for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) {
      const u = k / (nx - 1), t = j / (ny - 1), p = pin(A, B, u);
      p.y -= t * Hd; p.addScaledVector(n, 0.03 * Math.sin(u * Math.PI * 6) * (0.4 + t));
      P.set([p.x, Math.max(floor, p.y), p.z], 3 * (j * nx + k));
    }
    return P;
  };
  const dx = Wd / (nx - 1), dy = Hd / (ny - 1), G = 9.8 / ((ctx.fps || 30) * SUB) ** 2, links = [];
  for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) {
    const i = j * nx + k;
    if (k < nx - 1) links.push([i, i + 1, dx]);
    if (j < ny - 1) links.push([i, i + nx, dy]);
    if (k < nx - 1 && j < ny - 1) links.push([i, i + nx + 1, Math.hypot(dx, dy)], [i + 1, i + nx, Math.hypot(dx, dy)]);
    if (k < nx - 2) links.push([i, i + 2, 2 * dx]);
    if (j < ny - 2) links.push([i, i + 2 * nx, 2 * dy]);
  }
  const step = (S, A0, B0, A, B) => {
    const X = S.P.slice(), Y = S.O.slice();
    for (let s = 1; s <= SUB; s++) {
      const a = A0.clone().lerp(A, s / SUB), b = B0.clone().lerp(B, s / SUB);
      for (let i = nx; i < N; i++) {
        const x = X[3 * i], y = X[3 * i + 1], z = X[3 * i + 2];
        const vx = (x - Y[3 * i]) * damp, vy = (y - Y[3 * i + 1]) * damp, vz = (z - Y[3 * i + 2]) * damp;
        Y[3 * i] = x; Y[3 * i + 1] = y; Y[3 * i + 2] = z;
        X[3 * i] = x + vx; X[3 * i + 1] = y + vy - G; X[3 * i + 2] = z + vz;
      }
      for (let k = 0; k < nx; k++) { const p = pin(a, b, k / (nx - 1)); Y.set(X.subarray(3 * k, 3 * k + 3), 3 * k); X.set([p.x, p.y, p.z], 3 * k); }
      for (let it = 0; it < iters; it++) for (const [i, j, L] of links) {
        const ax = X[3 * j] - X[3 * i], ay = X[3 * j + 1] - X[3 * i + 1], az = X[3 * j + 2] - X[3 * i + 2], d = Math.hypot(ax, ay, az) || 1e-6;
        const pi = i >= nx, pj = j >= nx; if (!pi && !pj) continue;
        const c = (d - L) / d * (pi && pj ? 0.5 : 1);
        if (pi) { X[3 * i] += ax * c; X[3 * i + 1] += ay * c; X[3 * i + 2] += az * c; }
        if (pj) { X[3 * j] -= ax * c; X[3 * j + 1] -= ay * c; X[3 * j + 2] -= az * c; }
      }
      for (let i = nx; i < N; i++) if (X[3 * i + 1] < floor) X[3 * i + 1] = floor;
    }
    return { P: X, O: Y };
  };
  // every frame's state is kept: f -> { S, A, B, exact } (off: the cloth was not held that frame). A chain starts flat (warmed)
  // where nothing was kept the frame before and steps on from the frame before otherwise. exact: the chain started where a
  // straight play from the film's start starts it (ctx.fresh(f): the act was off screen the frame before, or the cloth was
  // released). Then the state is the one a straight play (a render) has. A seek or a scrub starts a chain that is not exact.
  // needs(f) names the first frame the engine plays (undrawn) for an exact state at f, null when it has one
  const memo = new Map(); let lastS = null;
  const needs = f => {
    if (memo.get(f)?.exact) return null;
    for (let g = f - 1; g >= 0; g--) { if (memo.get(g)?.exact) return g + 1; if (ctx.fresh?.(g) ?? true) return g; }
    return 0;
  };
  return { obj: g, needs, apply: (v, f) => {
    const H = handsOf(o.who, ctx.group), on = H.l && H.r && (o.from == null || f >= o.from) && (o.to == null || f <= o.to);
    const prev = memo.get(f - 1), have = memo.get(f), exact0 = prev ? prev.exact : !!ctx.fresh?.(f);
    g.visible = !!on; if (!on) { if (!have?.exact) memo.set(f, { off: true, exact: exact0 }); return; }
    let e = have?.exact && have.S ? have : null;
    if (!e) {
      let S;
      // a quick frame (ctx.quick: a scrub, a playback that dropped frames) with no frame before goes on from the last state
      // drawn, one step: not exact, as cheap as a straight frame (a flat start warms 30 steps)
      if (prev?.S) S = step(prev.S, prev.A, prev.B, H.l, H.r);
      else if (ctx.quick?.() && lastS) S = step(lastS.S, lastS.A, lastS.B, H.l, H.r);
      else { const F = flatAt(H.l, H.r); S = { P: F, O: F.slice() }; for (let w = 0; w < warm; w++) S = step(S, H.l, H.r, H.l, H.r); }
      memo.set(f, e = { S, A: H.l.clone(), B: H.r.clone(), exact: exact0 && (!!prev?.S || !ctx.quick?.() || !lastS) });
    }
    lastS = e; const P = e.S.P, fold = spec.folds || 0;
    for (let i = 0; i < N; i++) pos.setXYZ(i, P[3 * i], P[3 * i + 1], P[3 * i + 2]);
    if (fold) {
      geo.computeVertexNormals(); const nr = geo.attributes.normal;
      for (let j = 1; j < ny; j++) for (let k = 0; k < nx; k++) {
        const i = j * nx + k, u = k / (nx - 1), t = j / (ny - 1), a = fold * Math.sin(u * Math.PI * 7 + 1.3 * t) * (0.35 + t);
        pos.setXYZ(i, pos.getX(i) + nr.getX(i) * a, pos.getY(i) + nr.getY(i) * a, pos.getZ(i) + nr.getZ(i) * a);
      }
    }
    pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  } };
};
