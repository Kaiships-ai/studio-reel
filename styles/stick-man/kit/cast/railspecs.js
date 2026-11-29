// The rail cast as data: the three hats that read at thumbnail size (the engineer's striped railroad cap, the boss's bowler,
// the magnate's top hat), the monocle, and the cast specs that wear them. Importing it registers nothing: kit/cast/rail.js
// puts these specs into engine/play.js SPECS (with the rail's hand props, fx and poses) for a film that loads it, and the
// catalog (kit/cast/castspecs.js, parts/head.js) reads them from here. Colours are linear (like cast.js).
import * as THREE from 'three';
import { solid, lathe, W_M, hairCap, GUARD } from '#engine/cast.js';
import { toon } from '#engine/look.js';
import { DEG } from '#engine/mathx.js';

const W = W_M, HA = 0.5 * W;
const L = c => c.map(x => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));   // sRGB -> linear
const mat = (rgb, o = {}) => toon(rgb, { sheen: 0, rough: 1, char: 1, ...o });
const stripes = (a, b, n = 18) => { const cv = document.createElement('canvas'); cv.width = 512; cv.height = 64; const g = cv.getContext('2d');
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; g.fillRect(i * 512 / n, 0, 512 / n + 1, 64); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------------------------------------------------------------- hats (spec `hair` builders: () => Group on the head)
// railroad cap: a puffy round crown of blue-and-white pinstripe, wider than the head, a short stiff bill (rail f0-f120)
export function railCap(a = '#e9eef6', b = '#3b5f9e', tilt = 10) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG;
    const y0 = 0.30 * W, R = 0.55 * W, Hc = 0.30 * W, pr = [[0, y0], [R * 0.88, y0]];
    for (let i = 0; i <= 16; i++) { const t = i / 16, ang = t * Math.PI / 2; pr.push([R * (1 + 0.10 * Math.sin(ang * 2)) * Math.pow(Math.cos(ang), 0.55), y0 + Hc * Math.sin(ang)]); }
    const crown = solid(lathe(pr, 64), mat([1, 1, 1], { map: stripes(a, b, 26) })); crown.position.z = -0.02 * W; g.add(crown);
    const band = solid(new THREE.CylinderGeometry(0.47 * W, 0.47 * W, 0.07 * W, 48, 1, true), mat(L([0.20, 0.30, 0.52]))); band.material.side = THREE.DoubleSide; band.position.y = y0 + 0.03 * W; g.add(band);
    const bill = new THREE.CylinderGeometry(0.40 * W, 0.40 * W, 0.03 * W, 40, 1, false, -0.95, 1.9); const bm = solid(bill, mat(L([0.16, 0.22, 0.38])));
    bm.scale.set(1.05, 1, 1.25); bm.position.set(0, y0 - 0.01 * W, 0.06 * W); bm.rotation.x = 0.18; g.add(bm);
    return g;
  }, { part: 'railCap', params: { a, b, tilt } });
}
// bowler: a round dome, a narrow brim curled up at the sides
export function bowler(c = [0.03, 0.03, 0.035], band = [0.012, 0.012, 0.014], tilt = 6) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG; const y0 = 0.36 * W, pr = [[0, y0]];
    for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI / 2; pr.push([0.42 * W * Math.pow(Math.cos(a), 0.65), y0 + 0.50 * W * Math.sin(a)]); }
    g.add(solid(lathe(pr, 56), mat(c, { shade: [0.75, 0.75, 0.9] })));
    const bd = solid(new THREE.CylinderGeometry(0.425 * W, 0.42 * W, 0.09 * W, 48, 1, true), mat(band)); bd.material.side = THREE.DoubleSide; bd.position.y = y0 + 0.055 * W; g.add(bd);
    const bp = []; for (let i = 0; i <= 10; i++) { const r = 0.41 * W + 0.16 * W * i / 10; bp.push([r, y0 + 0.10 * W * Math.pow(i / 10, 2.2)]); }   // the brim curls up at the edge
    const brim = solid(lathe(bp.concat([[0.575 * W, y0 + 0.13 * W], [0.41 * W, y0 + 0.03 * W]]), 56), mat(c.map(x => x * 1.6 + 0.02))); brim.scale.z = 0.86; g.add(brim);
    return g;
  }, { part: 'bowler', params: { c, band, tilt } });
}
// top hat: a tall slightly flared silk crown, a ribbon band, a curled brim (the magnate)
export function topHat(c = [0.03, 0.03, 0.04], band = [0.30, 0.04, 0.06], tilt = 4) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -tilt * DEG; const y0 = 0.36 * W, Hh = 0.95 * W;
    const crown = solid(lathe([[0, y0], [0.40 * W, y0], [0.37 * W, y0 + Hh * 0.55], [0.43 * W, y0 + Hh], [0, y0 + Hh]], 48), mat(c, { shade: [0.7, 0.7, 0.9] })); g.add(crown);
    const bd = solid(new THREE.CylinderGeometry(0.395 * W, 0.405 * W, 0.15 * W, 48, 1, true), mat(band)); bd.material.side = THREE.DoubleSide; bd.position.y = y0 + 0.09 * W; g.add(bd);
    const bp = []; for (let i = 0; i <= 10; i++) { const r = 0.40 * W + 0.26 * W * i / 10; bp.push([r, y0 + 0.08 * W * Math.pow(i / 10, 2.5)]); }
    const brim = solid(lathe(bp.concat([[0.66 * W, y0 + 0.10 * W], [0.40 * W, y0 + 0.02 * W]]), 56), mat(c)); brim.scale.z = 0.86; g.add(brim);
    return g;
  }, { part: 'topHat', params: { c, band, tilt } });
}
// a monocle on its chain: a gold ring over the face's right eye (rides the head, not the face card)
export function monocle(c = L([0.95, 0.74, 0.25])) {
  return Object.assign(() => { const g = new THREE.Group(), r = solid(new THREE.TorusGeometry(0.075 * W, 0.010 * W, 8, 28), mat(c, { sheen: 0.6 }), 0.004);
    r.position.set(0.16 * W, 0.04 * W, HA * 0.98); g.add(r); return g; }, { part: 'monocle', params: { c } });
}

// ---------------------------------------------------------------- cast specs (kit/cast/rail.js registers them into engine/play.js SPECS)
export const RAIL_SPECS = {
  // the young engineer: striped railroad cap over brown hair, teal waistcoat on a cream shirt, a red neckerchief
  ENGINEER: { name: 'Engineer', shirt: [1, 1, 1], hair: [hairCap(L([0.40, 0.24, 0.12])), railCap()],
    clothes: [{ vest: L([0.12, 0.58, 0.52]) }, { kerchief: L([0.80, 0.12, 0.12]) }] },
  // the boss: bowler, mustard window-pane check waistcoat, brass buttons, grey hair; stocky
  BOSS: { name: 'Boss', shirt: [1, 1, 1], hair: [bowler()], girth: 1.18,
    clothes: [{ vest: L([0.86, 0.66, 0.14]), check: L([0.40, 0.26, 0.06]) }] },
  // the rival magnate: top hat, black suit with gold pinstripes, a monocle; slim
  MAGNATE: { name: 'Magnate', shirt: L([0.16, 0.12, 0.20]), hair: [monocle()], girth: 0.92, gloves: [0.97, 0.96, 0.93],   // wears costume ['hat:top'] so lose_hat can fly it
    clothes: [{ vest: L([0.10, 0.08, 0.12]), pin: L([0.86, 0.66, 0.20]) }, { bowtie: L([0.70, 0.08, 0.10]) }] },
  // the rival's conductor: navy uniform and peaked cap (the guard cap in navy, brass badge)
  CONDUCTOR: { ...GUARD, name: 'Conductor', shirt: L([0.16, 0.24, 0.50]) },
  // crew: flat caps and work shirts
  CREW1: { name: 'Crew 1', shirt: L([0.62, 0.46, 0.30]), hair: [hairCap(L([0.20, 0.14, 0.10])), bowler(L([0.42, 0.30, 0.18]), L([0.25, 0.16, 0.08]))], clothes: [{ vest: L([0.36, 0.42, 0.30]) }] },
  CREW2: { name: 'Crew 2', shirt: L([0.70, 0.70, 0.66]), hair: [hairCap(L([0.08, 0.06, 0.05])), railCap('#d9d1c3', '#7a5a3a')], clothes: [{ vest: L([0.55, 0.30, 0.18]) }] },
  CREW3: { name: 'Crew 3', shirt: L([0.60, 0.68, 0.80]), hair: [hairCap(L([0.62, 0.36, 0.16])), bowler(L([0.30, 0.26, 0.22]))], clothes: [{ vest: L([0.24, 0.30, 0.46]) }] },
};
