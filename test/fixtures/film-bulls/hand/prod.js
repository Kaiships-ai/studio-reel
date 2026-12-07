// The production look of the bulls film (film-only, nothing in the kit changes; the reel heads import it after fx.js).
//   prodlook   one per act: the set painted in three flat tones (the kit's soft form gradient cut into bands), a lit-side
//              highlight band on every toon material that has none (figures and the bull: three tones), and every stick
//              limb redrawn as a rubber hose (one smooth arc from shoulder to hand, bowed even when straight, its middle
//              dragging behind a moving hand). Runs after the act poses its actors, before the frame renders.
//   herobull   wrapped: the bull's body on twos like the people (its walk, head and tail hold each drawing two frames),
//              except inside o.ones spans (a charge: fast action stays on ones, the industry rule for speed and pans)
import * as THREE from 'three';
import { MAKE } from '#engine/verbs_fx.js';
import { toonify, SET_LOOK } from '#engine/look.js';
import { BULL_OPT } from '/test/fixtures/film-bulls/hand/bull2.js';
import { EYE } from '#engine/eyegeom.js';
import { EXPR } from '#engine/faces.js';

// ---------------------------------------------------------------- bands
const K_LINE = 'float k = mix(cel, smoothstep(-0.10, 0.75, ndl) * smoothstep(0.35, 0.65, shw), uSoft);';
const HI_AT = '// practical light: everything direct except the sun';
// one shared set of band uniforms (the act that is on screen writes them before it renders)
const BU = { uBand: { value: 1 }, uMid: { value: 0.52 }, uB1: { value: 0.26 }, uB2: { value: 0.6 }, uHi: { value: 0.1 }, uHiAt: { value: 0.62 } };
function band(m, hi) {
  if (m.userData.prodBand) return; m.userData.prodBand = true;
  const prev = m.onBeforeCompile, U = { ...BU, uHiK: { value: hi } };
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r); Object.assign(sh.uniforms, U);
    sh.fragmentShader = 'uniform float uBand, uMid, uB1, uB2, uHi, uHiAt, uHiK;\n' + sh.fragmentShader
      .replace(K_LINE, `float gS = smoothstep(-0.10, 0.75, ndl) * smoothstep(0.35, 0.65, shw);
      float gB = uMid * smoothstep(uB1 - 0.025, uB1 + 0.025, gS) + (1.0 - uMid) * smoothstep(uB2 - 0.025, uB2 + 0.025, gS);
      float k = mix(cel, mix(gS, gB, uBand), uSoft);`)
      .replace(HI_AT, `col *= 1.0 + uHi * uHiK * smoothstep(uHiAt - 0.03, uHiAt + 0.03, ndl) * shw * (1.0 - fr) * (1.0 - uSoft);
      ${HI_AT}`);
  };
  const key = m.customProgramCacheKey?.bind(m);
  m.customProgramCacheKey = () => (key ? key() : '') + '|prodband' + hi;
  m.needsUpdate = true;
}
const underStick = o => { for (let q = o; q; q = q.parent) if (q.userData?.stick) return q; return null; };
function paint(group, o) {
  group.traverse(x => {
    if (!x.isMesh) return;
    for (const m of Array.isArray(x.material) ? x.material : [x.material]) {
      if (!m || !m.isMeshStandardMaterial || m.userData.noToon) continue;
      if (!m.userData.toon) { if (underStick(x)) continue; toonify(m, SET_LOOK); }
      band(m, underStick(x) ? o.hiFig ?? 1 : o.hiProp ?? 1);
    }
  });
}

// ---------------------------------------------------------------- rubber hose
// a limb tube (cast.js Tube: n rings of 10 vertices, root-local) redrawn along a quadratic arc between its two ends
const RAD = 10, tmp = new THREE.Vector3();
function rings(P, n) { const c = []; for (let i = 0; i < n; i++) { const v = new THREE.Vector3(); for (let j = 0; j < RAD; j++) v.add(tmp.fromBufferAttribute(P, i * RAD + j)); c.push(v.multiplyScalar(1 / RAD)); } return c; }
function arc(A, C, E, n) {   // quadratic Bezier A-C-E resampled to n points evenly by length
  const dense = []; for (let i = 0; i <= 48; i++) { const s = i / 48; dense.push(new THREE.Vector3().copy(A).multiplyScalar((1 - s) ** 2).addScaledVector(C, 2 * (1 - s) * s).addScaledVector(E, s * s)); }
  const cum = [0]; for (let i = 1; i < dense.length; i++) cum.push(cum[i - 1] + dense[i].distanceTo(dense[i - 1]));
  const out = [], tot = cum.at(-1) || 1e-6; let j = 0;
  for (let i = 0; i < n; i++) { const s = tot * i / (n - 1); while (j < dense.length - 2 && cum[j + 1] < s) j++; const u = (s - cum[j]) / Math.max(1e-9, cum[j + 1] - cum[j]); out.push(dense[j].clone().lerp(dense[j + 1], Math.min(1, u))); }
  return out;
}
function retube(mesh, pts, r) {   // cast.js Tube.set, the same parallel transport, over the first pts.length rings
  const P = mesh.geometry.attributes.position, N = mesh.geometry.attributes.normal, n = pts.length;
  const t = new THREE.Vector3(), nr = new THREE.Vector3(0, 0, 1), bn = new THREE.Vector3(), d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    t.subVectors(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
    if (i === 0) { nr.set(0, 0, 1); if (Math.abs(nr.dot(t)) > 0.9) nr.set(1, 0, 0); }
    nr.addScaledVector(t, -nr.dot(t)).normalize(); bn.crossVectors(t, nr);
    for (let j = 0; j < RAD; j++) { const a = 2 * Math.PI * j / RAD; d.copy(nr).multiplyScalar(Math.cos(a)).addScaledVector(bn, Math.sin(a));
      P.setXYZ(i * RAD + j, pts[i].x + d.x * r, pts[i].y + d.y * r, pts[i].z + d.z * r); N.setXYZ(i * RAD + j, d.x, d.y, d.z); }
  }
  P.needsUpdate = N.needsUpdate = true;
}
// H: per-limb memory { E: the end last seen, bow, drag } so a held drawing (on twos) keeps its exact shape
function hoseLimb(mesh, H, o) {
  const P = mesh.geometry.attributes.position, nAll = P.count / RAD, leg = nAll === 18, n = leg ? 13 : nAll;
  const c = rings(P, n), A = c[0], E = c[n - 1], ch = E.clone().sub(A), L = ch.length(); if (L < 1e-4) return;
  const u = ch.clone().divideScalar(L), mid = A.clone().add(E).multiplyScalar(0.5);
  const J = c[Math.floor(n / 2)].clone().add(c[Math.ceil(n / 2) - (n % 2 ? 0 : 1)]).multiplyScalar(0.5);
  const b0 = J.clone().sub(mid); b0.addScaledVector(u, -b0.dot(u));
  const r = tmp.fromBufferAttribute(P, 0).distanceTo(c[0]);
  // the bow: the drawn bend, at least minBow of the chord (a rubber arm never reads as a stick), at most maxBow
  const dir = b0.length() > 1e-3 ? b0.clone().normalize() : (() => { const g = new THREE.Vector3(Math.sign(A.x || 1) * 0.35, leg ? 0 : -1, leg ? 1 : 0.2); g.addScaledVector(u, -g.dot(u)); return g.normalize(); })();
  let bow = dir.multiplyScalar(Math.max(b0.length() * (o.keep ?? 0.85), (leg ? o.legBow ?? 0.05 : o.armBow ?? 0.13) * L));
  // drag: the middle of the hose trails a moving end (follow-through), carried over the held frame of a drawing
  // (a new drawing sets it from the end's move since the last drawing; the held frame of a drawing keeps it)
  if (!H.E) H.drag = null;
  else if (E.distanceTo(H.E) > 1e-5) { const v = E.clone().sub(H.E); v.addScaledVector(u, -v.dot(u)); H.drag = v.multiplyScalar(-(leg ? 0.3 : o.drag ?? 1.1)); }
  if (!H.E || E.distanceTo(H.E) > 1e-5) H.E = E.clone();
  if (H.drag) bow.add(H.drag);
  const bl = bow.length(), mx = (o.maxBow ?? 0.32) * L; if (bl > mx) bow.multiplyScalar(mx / bl);
  const C = mid.clone().addScaledVector(bow, 2), pts = arc(A, C, E, n);
  retube(mesh, pts, r);
}
function limbsOf(root) { const out = []; for (const ch of root.children) if (ch.isMesh && ch.material?.isMeshBasicMaterial && [160, 180].includes(ch.geometry?.attributes?.position?.count)) out.push(ch); return out; }

// the faces: bigger pupils (less stare), less white above them in a fright, heavier brows on every s2 design. Runs at the
// act's build, after play.js has put the s2 designs into EXPR (a module import runs before that and would be overwritten)
const browed = new WeakSet();
function facePass(F) {
  Object.assign(EYE, F.eye || {});
  for (const d of Object.values(EXPR)) if (d && typeof d === 'object' && d.style === 's2' && !browed.has(d)) { browed.add(d); d.bw = (d.bw || 1) * (F.bw ?? 1); }
}
MAKE.prodlook = (stage, o, ctx) => {
  if (o.bull) Object.assign(BULL_OPT, o.bull);   // before the act's bull is built (prodlook is the act's first make)
  if (o.faces) facePass(o.faces);
  const obj = new THREE.Group(); ctx.group.add(obj);
  // (paint is idempotent and runs every frame, so a material made mid-act is banded on its first frame whatever came before)
  // a frame with no memory of the frame before starts the hoses from rest (the kit's rule, kit/cast/hoodie.js): no drag
  // carried from a frame seen earlier somewhere else in the film
  // every frame keeps the hoses' memory before and after it (f -> { before, after, exact }, like kit/fx/heldcloth.js): a frame
  // starts from the frame before's `after`, or from rest when there is none; exact when that chain starts where a straight
  // play starts it (ctx.fresh: the act was off screen the frame before). needs(f): the frame the engine plays from (undrawn)
  // for an exact memory at f, so a jump draws the hoses a straight play (a render) draws
  const memo = new Map(); let sticks = null;
  const copy = M => new Map([...M].map(([m, h]) => [m, { E: h.E?.clone(), drag: h.drag?.clone() ?? null }]));
  const needs = f => {
    if (!o.hose || memo.get(f)?.exact) return null;
    for (let g = f - 1; g >= 0; g--) { if (memo.get(g)?.exact) return g + 1; if (ctx.fresh?.(g) ?? true) return g; }
    return 0;
  };
  return { obj, needs, apply: (v, f) => {
    Object.assign(BU.uBand, { value: o.band ?? 1 }); BU.uMid.value = o.mid ?? 0.52; BU.uHi.value = o.hi ?? 0.1;
    paint(ctx.group, o);
    if (!o.hose) return;
    const prev = memo.get(f - 1), have = memo.get(f);
    const e = have?.exact ? have : { before: prev ? prev.after : new Map(), exact: prev ? prev.exact : !!ctx.fresh?.(f) };
    const mem = copy(e.before);
    sticks ||= (() => { const s = []; ctx.group.traverse(x => { if (x.userData?.stick) s.push(x); }); return s; })();
    for (const root of sticks) { if (!root.visible) continue;
      for (const m of limbsOf(root)) { if (!mem.has(m)) mem.set(m, {}); hoseLimb(m, mem.get(m), o.hose); } }
    if (e !== have) memo.set(f, { before: e.before, after: mem, exact: e.exact });
  } };
};

// ---------------------------------------------------------------- the bull on twos
const hb = MAKE.herobull;
MAKE.herobull = (stage, o, ctx) => {
  const b = hb(stage, o, ctx);
  if (!o.twos) return b;
  const ones = f => (o.ones || []).some(([a, z]) => f >= a && f <= z);
  return { ...b, apply: (v, f, env) => b.apply(v, ones(f) ? f : f - ((f - (o.twos.from ?? 0)) % 2 + 2) % 2, env) };
};
