// The soldiers' kit (p1q lane A3, 02/12; rick SH050 the throne guards, SH170 the guard on the wall walk, SH070 the army): a
// grey helmet and a spear. Props only: the bodies, faces and clothes stay the kit's approved ones. Opt-in: importing this
// module adds the spear to the hand props (as kit/cast/handprops-lit.js does); nothing else changes.
//   helmet(o)          a hair-slot part (as kit/cast/extras.js hats: engine/cast.js builds it round the head centre, y up):
//                      a riveted grey dome in eight hammered plates, a gold brow band with a red gem, a gold
//                      spike with a tuft of red horsehair; toon solids with the engine's ink hull
//   BUILD.spear        a hand prop: a 2.3 m ash pole, a leaf blade with a crescent side blade (rick's guard halberd), a red
//                      tassel, a steel butt; held upright in one fist ('up'), the grip 0.85 m above the butt
import * as THREE from 'three';
import { toon } from '#engine/look.js';
import { solid as inkSolid, lathe } from '#engine/cast.js';
import { BUILD } from '#kit/cast/handprops.js';
import { rng } from '#engine/rng.js';

const W = 0.60, HA = 0.5 * W, HB = 0.5 * 0.94 * W, DEG = Math.PI / 180, INK_T = 0.036 * W;
const css = (c, a = 1) => `rgba(${c.map(v => Math.round(255 * Math.max(0, Math.min(1, v)))).join(',')},${a})`;
const TEX = new Map();
const once = (k, f) => TEX.get(k) || TEX.set(k, f()).get(k);
// hammered steel plates: eight vertical panels (u round the head), each its own grey, a dark seam, a lit edge, dents
const plateTex = grey => once('plate' + grey.join(), () => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const c = cv.getContext('2d'), r = rng(0x4e1);
  c.fillStyle = css(grey); c.fillRect(0, 0, 256, 128);
  for (let k = 0; k < 8; k++) { const x = k * 32, g = c.createLinearGradient(x, 0, x + 32, 0), j = 0.9 + 0.2 * r(); g.addColorStop(0, css(grey.map(v => v * 1.18 * j))); g.addColorStop(0.5, css(grey.map(v => v * j))); g.addColorStop(1, css(grey.map(v => v * 0.82 * j)));
    c.fillStyle = g; c.fillRect(x, 0, 32, 128); c.fillStyle = css([0.12, 0.12, 0.14], 0.8); c.fillRect(x, 0, 3, 128); c.fillStyle = css([1, 1, 1], 0.25); c.fillRect(x + 4, 0, 2, 128);
    for (let d = 0; d < 6; d++) { c.fillStyle = css(r() > 0.5 ? [1, 1, 1] : [0.1, 0.1, 0.12], 0.12); c.beginPath(); c.ellipse(x + 6 + 20 * r(), 10 + 100 * r(), 4, 3, 0, 0, 7); c.fill(); } }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; return t; });
const ink = (geo, mat, t = INK_T) => inkSolid(geo, mat, t);
// the head's surface out by `out` from latitude la0 to la1 (degrees), as a lathe
const shell = (la0, la1, out, n = 14, top = true) => { const p = []; if (top) p.push([0, HB + out]); for (let i = n; i >= 0; i--) { const la = (la0 + (la1 - la0) * i / n) * DEG; p.push([(HA + out) * Math.cos(la), (HB + out) * Math.sin(la)]); } return p.reverse(); };

export function helmet({ grey = [0.64, 0.66, 0.7], gold = [0.8, 0.58, 0.18], red = [0.72, 0.07, 0.06], tilt = 4, plume = 'tuft' } = {}) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG;
    const steel = toon([1, 1, 1], { map: plateTex(grey), sheen: 0.2, rough: 0.55, rim: 0.3 }), goldM = toon(gold, { sheen: 0.7, rough: 0.3 }), redM = toon(red, { sheen: 0.2, rough: 0.7 });
    // the dome, its seam at the back (engine lathe), down to the brow
    const dome = lathe([[0, HB + 0.055 * W], ...shell(10, 89, 0.055 * W, 16, false).reverse()].reverse(), 40); g.add(ink(dome, steel));
    // eight raised ribs over the crown, a rivet at each foot
    for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2, pts = [];
      for (let i = 0; i <= 8; i++) { const la = (12 + 76 * i / 8) * DEG, R = HA + 0.07 * W; pts.push(new THREE.Vector3(R * Math.cos(la) * Math.sin(a), (HB + 0.07 * W) * Math.sin(la), R * Math.cos(la) * Math.cos(a))); }
      g.add(ink(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.018 * W, 5, false), toon(grey.map(v => v * 0.8), { sheen: 0.6, rough: 0.3 }), INK_T * 0.6)); }
    // the brow band, gold, with rivets and a red gem at the front
    const band = []; for (let i = 0; i <= 6; i++) { const la = (6 + 14 * i / 6) * DEG; band.push([(HA + 0.085 * W) * Math.cos(la), (HB + 0.085 * W) * Math.sin(la)]); }
    band.push([(HA + 0.04 * W) * Math.cos(20 * DEG), (HB + 0.04 * W) * Math.sin(20 * DEG)], [(HA + 0.04 * W) * Math.cos(6 * DEG), (HB + 0.04 * W) * Math.sin(6 * DEG)], band[0]);
    g.add(ink(lathe(band, 40), goldM));
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2, R = HA + 0.09 * W, y = (HB + 0.09 * W) * Math.sin(13 * DEG), m = new THREE.Mesh(new THREE.SphereGeometry(0.018 * W, 6, 5), goldM); m.position.set(R * Math.sin(a), y, R * Math.cos(a)); g.add(m); }
    const gem = ink(new THREE.SphereGeometry(0.06 * W, 14, 10).scale(1, 1.25, 0.7), toon(red, { sheen: 0.9, rough: 0.15 })); gem.position.set(0, (HB + 0.1 * W) * Math.sin(13 * DEG), HA + 0.1 * W); g.add(gem);
    // the spike and the plume: a gold finial, a short spike, a tuft of red horsehair falling from it
    const fin = ink(new THREE.SphereGeometry(0.06 * W, 12, 10), goldM); fin.position.set(0, HB + 0.11 * W, 0); g.add(fin);
    const sp = ink(new THREE.ConeGeometry(0.035 * W, 0.22 * W, 10), goldM); sp.position.set(0, HB + 0.24 * W, 0); g.add(sp);
    // the plume: a compact tuft of red horsehair, each lock up and out from the spike's tip, falling back at its end
    if (plume) { const r = rng(0x9e1), top = HB + 0.33 * W;
      for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2 + r() * 0.3, L = 0.2 * W + 0.08 * W * r(), out = 0.12 * W + 0.06 * W * r(), pts = [];
        for (let i = 0; i <= 6; i++) { const t = i / 6; pts.push(new THREE.Vector3(Math.sin(a) * out * t, top + L * Math.sin(t * 2.4) * 0.9 - 0.04 * W, Math.cos(a) * out * t - 0.03 * W * t)); }
        const curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, 8, 0.034 * W, 5, false), p = geo.attributes.position;
        for (let i = 0; i < p.count; i++) { const s = Math.floor(i / 6) / 8, k2 = 1 - 0.75 * s, ctr = curve.getPointAt(Math.min(1, s));   // taper each lock to a point
          p.setXYZ(i, ctr.x + (p.getX(i) - ctr.x) * k2, ctr.y + (p.getY(i) - ctr.y) * k2, ctr.z + (p.getZ(i) - ctr.z) * k2); }
        geo.computeVertexNormals(); g.add(ink(geo, redM, INK_T * 0.5)); } }
    return g;
  }, { part: 'a3Helmet', params: { grey, gold, red, tilt, plume } });
}

// ---------------------------------------------------------------- the spear
const P_INK = 0.032 * W;
const sol = (geo, col, o = {}) => { const m = ink(geo, toon(col, { sheen: 0.25, rough: 0.5, ...o }), P_INK); m.layers.enable(1); return m; };
// a wood grain for the pole (long streaks)
const grainTex = () => once('grain', () => { const cv = document.createElement('canvas'); cv.width = 64; cv.height = 512; const c = cv.getContext('2d'), r = rng(0x6a1);
  c.fillStyle = css([0.5, 0.32, 0.16]); c.fillRect(0, 0, 64, 512);
  for (let i = 0; i < 40; i++) { const x = r() * 64; c.strokeStyle = css(r() > 0.5 ? [0.32, 0.19, 0.08] : [0.66, 0.46, 0.26], 0.6); c.lineWidth = 1 + 2 * r(); c.beginPath(); c.moveTo(x, 0); for (let y = 0; y <= 512; y += 32) c.lineTo(x + (r() - 0.5) * 3, y); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; });
export const SPEAR = { len: 2.3, grip: 0.85 };   // m: the whole spear, the fist above the butt
BUILD.spear = function spear() {
  const g = new THREE.Group(), L = SPEAR.len, y0 = -SPEAR.grip, steel = [0.62, 0.64, 0.68], red = [0.72, 0.07, 0.06];
  const pole = sol(new THREE.CylinderGeometry(0.016, 0.019, L - 0.42, 10), [1, 1, 1], { map: grainTex(), rough: 0.6 }); pole.position.y = y0 + (L - 0.42) / 2; g.add(pole);
  const butt = sol(new THREE.CylinderGeometry(0.021, 0.014, 0.08, 10), steel, { sheen: 0.6, rough: 0.3 }); butt.position.y = y0 + 0.04; g.add(butt);
  const ytop = y0 + L - 0.42;
  const collar = sol(new THREE.CylinderGeometry(0.024, 0.02, 0.07, 10), steel, { sheen: 0.6, rough: 0.3 }); collar.position.y = ytop + 0.02; g.add(collar);
  // the leaf blade: a flat lathe-like spindle, wide at a third of its length
  const blade = new THREE.LatheGeometry([[0, 0], [0.03, 0.03], [0.045, 0.11], [0.035, 0.22], [0.0, 0.34]].map(([r, y]) => new THREE.Vector2(r, y)), 4); blade.scale(1, 1, 0.28);
  const bl = sol(blade, steel, { sheen: 0.8, rough: 0.2 }); bl.position.y = ytop + 0.05; g.add(bl);
  // the crescent side blade (rick's guard halberd), on the +x side, its edge out
  const cr = new THREE.Shape(); cr.moveTo(0, -0.07); cr.quadraticCurveTo(0.2, -0.1, 0.22, 0.06); cr.quadraticCurveTo(0.12, -0.02, 0, 0.05); cr.closePath();
  const cg = new THREE.ExtrudeGeometry(cr, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.004, bevelSegments: 1, curveSegments: 10 }); cg.translate(0.012, 0, -0.004);
  const cm = sol(cg, steel, { sheen: 0.8, rough: 0.2 }); cm.position.y = ytop + 0.07; g.add(cm);
  // the tassel: red horsehair falling round the collar
  const rr = rng(0x7a5); for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2 + rr() * 0.4, l = 0.12 + 0.05 * rr(), t = sol(new THREE.ConeGeometry(0.012, l, 5), red, { rough: 0.8 });
    t.position.set(Math.sin(a) * 0.028, ytop - l / 2 + 0.01, Math.cos(a) * 0.028); t.rotation.set(Math.cos(a) * 0.25 + Math.PI, 0, -Math.sin(a) * 0.25); g.add(t); }
  g.userData = { mode: 'up', grip: [0, 0, 0], mass: 2.2 };
  return g;
};
