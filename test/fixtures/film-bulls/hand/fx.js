// Film-only effects for the hand-made bulls film (nothing in the kit changes; the reel heads import this file):
//   gateOpen   the village gate's two red leaves bang open on a frame (the set's own closed leaves are hidden), a dark toril behind
//   dropCloth  a held cloth (kit heldCloth physics) that the holder lets go of on `drop`: the top edge is freed and it falls to the sand
//   cones      the explainer for "a bull's eyes have no red cones": three toon cones pop out beside the eye, the red one is struck out
//   bullVision the frame drains to a dull yellowish grey between from and to (the grade's saturation and tint, ramped)
//   dust       rick's cauliflower dust rolling out over the ground from a point on a frame (kit/fx/allout-smoke.js dustSkirt)
//   herobull   the kit creature plus the hero bull's extras (sniff, brow, blink spans) when the body offers rig.extra
import * as THREE from 'three';
import { MAKE } from '#engine/verbs_fx.js';
import { toon, lin } from '#engine/look.js';
import { solid } from '#engine/cast.js';
import { resolveProp } from '#kit/props/catalog.js';
import { CLOTH } from '#kit/fx/heldcloth.js';
import { dustSkirt } from '#kit/fx/allout-smoke.js';
import { card } from '#kit/fx/explain.js';

const B = (x, y, z) => new THREE.Vector3(x, z, -y);
const clamp01 = x => Math.max(0, Math.min(1, x));
const back = x => { const t = clamp01(x), c = 2.2; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const span = (spans, f, a = 6, b = 6) => Math.max(0, ...(spans || []).map(([s, e]) => Math.min(clamp01((f - s + a) / a), clamp01((e + b - f) / b))));

// ---------------------------------------------------------------- the gate
MAKE.gateOpen = (stage, o, ctx) => {
  const { open, x0 = 0.2, x1 = 2.8, y = 5.2, h = 3.5 } = o, g = new THREE.Group(); ctx.group.add(g);
  let leaves = null;
  // every mesh of the scene wholly inside the doorway's slab is hidden (every place's, as when all were built first); the first
  // tall painted one gives the leaves their material. Again for each place built later (placed: play.js boot builds from the playhead)
  const hideZone = () => {
    const hide = [], box = new THREE.Box3(), zone = new THREE.Box3().setFromPoints([B(x0 - 0.05, y - 0.2, -0.05), B(x1 + 0.05, y + 0.25, h + 0.05)]);
    let mat = null;
    stage.scene.traverse(m => { if (!m.isMesh) return; let p = m; while (p && p !== g) p = p.parent; if (p === g) return; box.setFromObject(m);
      if (!box.isEmpty() && zone.containsBox(box)) { hide.push(m); if (!mat && box.max.y - box.min.y > 3 && m.material?.map) mat = m.material; } });
    for (const m of hide) m.visible = false;
    return mat;
  };
  const build = () => {
    // the set's own closed leaves (planks, panels, straps, studs, handle): every mesh wholly inside the doorway's slab
    const mat = hideZone();
    const red = mat || toon([0.6, 0.17, 0.13]), iron = toon([0.24, 0.18, 0.17], { sheen: 0.4 }), w = (x1 - x0) / 2;
    leaves = [-1, 1].map(s => { const hinge = new THREE.Group(); hinge.position.copy(B(s < 0 ? x0 : x1, y - 0.06, 0)); g.add(hinge);
      const L = solid(new THREE.BoxGeometry(w - 0.02, h, 0.12), red, 0.012); L.position.set(-s * w / 2, h / 2, 0); hinge.add(L);
      for (const z of [0.55, 1.75, 2.95]) { const st = solid(new THREE.BoxGeometry(w - 0.1, 0.08, 0.03), iron, 0.006); st.position.set(-s * w / 2, z, 0.075); hinge.add(st); }
      return { hinge, s }; });
    // the dark of the toril behind the doorway (the ring's white tier wall stands 0.3 m behind the gate)
    const dark = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 0.2, h + 0.6), new THREE.MeshBasicMaterial({ color: lin(0.035, 0.022, 0.02) }));
    dark.position.copy(B((x0 + x1) / 2, y + 0.24, (h + 0.6) / 2)); dark.userData.noInk = true; g.add(dark);
  };
  // outward, toward the ring: a fast swing with an overshoot, a bounce off the stops
  return { obj: g, placed: () => { if (leaves) hideZone(); }, apply: (v, f) => { if (!leaves) build();
    const u = f - open, a = u < 0 ? 0 : u < 7 ? back(u / 7) : 1 + 0.06 * Math.exp(-(u - 7) / 5) * Math.cos((u - 7) * 0.9);
    for (const { hinge, s } of leaves) hinge.rotation.y = s * a * (o.angle ?? 1.15); } };
};

// ---------------------------------------------------------------- a cloth let go of: the kit heldCloth step with nothing pinned
// at: [[x, y, z] left top corner, [x, y, z] right top corner] where the holder's hands were on `drop`; it hangs there for a
// frame, then falls free to the sand (the held cloth of the same prop ends on the frame before)
MAKE.dropCloth = (stage, o, ctx) => {
  const spec = resolveProp(o.prop).entry.cloth, { nx, ny, sub: SUB, iters, damp } = CLOTH, floor = 0.02, Wd = spec.w, Hd = spec.h, N = nx * ny;
  const geo = new THREE.PlaneGeometry(1, 1, nx - 1, ny - 1), pos = geo.attributes.position;
  const mats = spec.materials?.() || [toon(spec.rgb || [0.8, 0.1, 0.1], { rough: 0.8 })];
  const g = new THREE.Group(); g.name = `dropCloth:${o.prop}`;
  for (const m of mats) { if (!spec.materials) m.side = THREE.DoubleSide; const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; g.add(me); }
  ctx.group.add(g);
  const A = B(...o.at[0]), Bv = B(...o.at[1]), n = new THREE.Vector3().crossVectors(Bv.clone().sub(A), new THREE.Vector3(0, 1, 0)).normalize();
  const P0 = new Float32Array(N * 3);
  for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) { const u = k / (nx - 1), t = j / (ny - 1), p = A.clone().lerp(Bv, u); p.y -= 0.05 * Math.sin(Math.PI * u) + t * Hd;
    p.addScaledVector(n, 0.03 * Math.sin(u * Math.PI * 6) * (0.4 + t) + (o.lean ?? 0.12) * t); P0.set([p.x, Math.max(floor, p.y), p.z], 3 * (j * nx + k)); }
  const dx = Wd / (nx - 1), dy = Hd / (ny - 1), G = 9.8 / ((ctx.fps || 30) * SUB) ** 2, links = [];
  for (let j = 0; j < ny; j++) for (let k = 0; k < nx; k++) { const i = j * nx + k;
    if (k < nx - 1) links.push([i, i + 1, dx]); if (j < ny - 1) links.push([i, i + nx, dy]);
    if (k < nx - 1 && j < ny - 1) links.push([i, i + nx + 1, Math.hypot(dx, dy)], [i + 1, i + nx, Math.hypot(dx, dy)]); }
  const step = S => {
    const X = S.P.slice(), Y = S.O.slice();
    for (let s = 1; s <= SUB; s++) {
      for (let i = 0; i < N; i++) { const x = X[3 * i], y = X[3 * i + 1], z = X[3 * i + 2], vx = (x - Y[3 * i]) * damp, vy = (y - Y[3 * i + 1]) * damp, vz = (z - Y[3 * i + 2]) * damp;
        Y[3 * i] = x; Y[3 * i + 1] = y; Y[3 * i + 2] = z; X[3 * i] = x + vx; X[3 * i + 1] = y + vy - G; X[3 * i + 2] = z + vz; }
      for (let it = 0; it < iters; it++) for (const [i, j, L] of links) {
        const ax = X[3 * j] - X[3 * i], ay = X[3 * j + 1] - X[3 * i + 1], az = X[3 * j + 2] - X[3 * i + 2], d = Math.hypot(ax, ay, az) || 1e-6, c = (d - L) / d * 0.5;
        X[3 * i] += ax * c; X[3 * i + 1] += ay * c; X[3 * i + 2] += az * c; X[3 * j] -= ax * c; X[3 * j + 1] -= ay * c; X[3 * j + 2] -= az * c; }
      for (let i = 0; i < N; i++) if (X[3 * i + 1] < floor) { X[3 * i + 1] = floor; X[3 * i] = Y[3 * i] + (X[3 * i] - Y[3 * i]) * 0.4; X[3 * i + 2] = Y[3 * i + 2] + (X[3 * i + 2] - Y[3 * i + 2]) * 0.4; }
    }
    return { P: X, O: Y };
  };
  const cache = new Map();
  const at = f => { if (f <= o.drop) return { P: P0, O: P0 }; const c = cache.get(f); if (c) return c;
    const prev = cache.get(f - 1); let S;
    if (prev) S = step(prev); else { S = { P: P0, O: P0.slice() }; for (let w = o.drop; w < f; w++) S = step(S); }
    cache.set(f, S); cache.delete(f - 4); return S; };
  return { obj: g, apply: (v, f) => {
    const live = f >= o.drop && (o.to == null || f <= o.to); g.visible = live; if (!live) return;
    const S = at(Math.min(f, o.drop + (o.settle ?? 75)));
    for (let i = 0; i < N; i++) pos.setXYZ(i, S.P[3 * i], S.P[3 * i + 1], S.P[3 * i + 2]);
    pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
  } };
};

// ---------------------------------------------------------------- "no red cones": three cones pop out beside the eye, red struck out
MAKE.cones = (stage, o, ctx) => {
  const g = new THREE.Group(); ctx.group.add(g); const s = o.size ?? 0.16;
  const C = [[0.18, 0.42, 1.0], [0.2, 0.78, 0.3], [0.95, 0.12, 0.1]].map((c, i) => { const m = solid(new THREE.ConeGeometry(s * 0.42, s, 20), toon(c, { sheen: 0.4 }), 0.01);
    const h = new THREE.Group(); h.add(m); m.rotation.z = Math.PI; h.position.set((i - 1) * s * 1.25, 0, 0); g.add(h); return h; });
  const xm = new THREE.MeshBasicMaterial({ color: lin(0.9, 0.04, 0.03) });
  const X = new THREE.Group(); for (const r of [0.8, -0.8]) { const b = solid(new THREE.BoxGeometry(s * 1.5, s * 0.22, s * 0.05), xm, 0.012); b.rotation.z = r; X.add(b); }
  X.position.set(s * 1.25, 0, s * 0.3); g.add(X);
  const lab = card('NO RED', { h: s * 0.7, fg: [1, 1, 1], bg: [0.85, 0.08, 0.06] }), L = lab.mesh, L0 = L.scale.clone(); L.position.set(s * 1.25, -s * 1.05, s * 0.3); g.add(L);
  return { obj: g, apply: (v, f) => { g.visible = f >= o.from && f <= o.to; if (!g.visible) return;
    g.position.copy(B(...o.at)); g.scale.setScalar(1);
    C.forEach((c, i) => { const k = back((f - o.from - i * 5) / 7); c.scale.setScalar(Math.max(0.001, k)); c.rotation.y = 0.04 * (f - o.from); });
    const kx = back((f - o.strike) / 6); X.scale.setScalar(Math.max(0.001, kx)); X.visible = f >= o.strike; L.visible = f >= o.strike + 3; L.scale.copy(L0).multiplyScalar(Math.max(0.001, back((f - o.strike - 3) / 6)));
    if (f >= o.strike) C[2].children[0].material.opacity = 1; },
    post: cam => g.lookAt(B(...cam)) };
};

// ---------------------------------------------------------------- bull vision: the grade drains to a dull yellowish grey
MAKE.bullVision = (stage, o, ctx) => {
  const U = stage.passes.grade.uniforms, K = { k: 0 };
  if (!stage.__bv) { stage.__bv = K;
    let sat = U.uSat.value; Object.defineProperty(U.uSat, 'value', { get: () => sat * (1 - stage.__bv.k) + 0.08 * stage.__bv.k, set: x => { sat = x; } });
    const tint = U.uTint.value, base = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(1.06, 1.0, 0.8), set0 = tint.set.bind(tint);
    tint.set = (x, y, z) => { base.set(x, y, z); return set0(...base.clone().lerp(Y, stage.__bv.k).toArray()); }; }
  const g = new THREE.Group(); ctx.group.add(g);
  return { obj: g, apply: (v, f) => { let k = 0; for (const [a, b] of o.spans) k = Math.max(k, clamp01((f - a) / (o.ramp ?? 10)) * clamp01((b - f) / 3 + 1)); stage.__bv.k = f > Math.max(...o.spans.map(s => s[1])) ? 0 : k; } };
};

// ---------------------------------------------------------------- rick's dust: cauliflower puffs rolling out from a point
MAKE.dust = (stage, o, ctx) => {
  const D = dustSkirt(ctx.group, { at: o.at, R: o.R ?? 2.2, r0: o.r0 ?? 0.12, r1: o.r1 ?? 0.45, n: o.n ?? 16, life: o.life ?? 40, f0: o.f, seed: o.seed ?? 11, light: o.light ?? [-0.5, -0.6, 0.6], opacity: o.opacity ?? 0.95, rise: o.rise ?? 0.35, flat: 0.7 });
  // one burst, not a loop: each puff runs once from f0 (dustSkirt loops by phase; the phase offsets spread them over the life)
  return { obj: D.group, apply: (v, f) => { const on = f >= o.f && f <= o.f + (o.life ?? 40); D.group.visible = on; if (on) D.update(f); } };
};

// ---------------------------------------------------------------- the hero bull's extras over the kit creature
MAKE.herobull = (stage, o, ctx) => {
  const base = MAKE.creature(stage, o, ctx), rig = base.obj.userData?.rig;
  return { ...base, apply: (v, f, env) => { base.apply(v, f, env); if (!base.obj.visible || !rig?.extra) return;
    rig.extra(f, { sniff: span(o.sniff, f, 6, 8), brow: -span(o.angry, f, 4, 8) + span(o.worried, f, 4, 8), blink: (o.blinks || []).some(b => f >= b && f < b + 5) ? 1 : 0 }); } };
};
