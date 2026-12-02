// The "Freeze Time" bistro chair (sp-experiment 02/12, the CODE path Kai picked blind). Same contract as built.js BUILT
// (Blender metres, origin bottom centre, front to -y, size held by the catalog test); freeze/index.js gathers it.
// Built in three axes (y up, front +z) from the craft library, then settled.
//   freeze/bistro-chair  a folding metal cafe chair in pale sage-grey paint: six seat slats, two curved back slats, thin
//                        round tube legs crossed in an X at each side (Fermob Bistro proportions: 89 cm, seat 45 cm)
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { canvas, texOf, css, once, INK, painted, brushwork, mesh, extrude, settle } from '#kit/props/craft/index.js';

const SAGE = [0.72, 0.75, 0.72], SAGE_D = [0.56, 0.60, 0.58], SAGE_L = [0.84, 0.86, 0.83], RUST = [0.66, 0.50, 0.36], CAP = [0.44, 0.47, 0.45];

// the paint: sage over a slight mottle, lighter streaks along the tube or slat, a darker worn edge top and bottom
function paintMap(key, { rivets = false, w = 256, h = 64 } = {}) {
  return once(`freeze:${key}`, () => texOf(canvas(w, h, (c, W, H) => {
    const r = rng(rivets ? 731 : 517);
    c.fillStyle = css(SAGE); c.fillRect(0, 0, W, H);
    brushwork(c, W, H, r, { blobs: 10, strokes: 40, a: 0.07, len: W * 0.25 });
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, css(SAGE_D, 0.6)); g.addColorStop(0.16, css(SAGE_L, 0.0)); g.addColorStop(0.3, css(SAGE_L, 0.35));
    g.addColorStop(0.55, css(SAGE_L, 0.0)); g.addColorStop(0.86, css(SAGE_D, 0.0)); g.addColorStop(1, css(SAGE_D, 0.6)); c.fillStyle = g; c.fillRect(0, 0, W, H);
    if (!rivets) return;
    c.strokeStyle = css(INK, 0.4); c.lineWidth = 2; c.strokeRect(5, 5, W - 10, H - 10);
    for (const u of [0.045, 0.955]) {   // a rivet at each end: rust dome, pale crown, plum ink rim, a rust bloom on the paint round it
      const x = u * W, y = H / 2, rr = H * 0.085;
      c.fillStyle = css(RUST, 0.18); c.beginPath(); c.arc(x, y, rr * 1.8, 0, 7); c.fill();
      c.fillStyle = css(RUST); c.beginPath(); c.arc(x, y, rr, 0, 7); c.fill();
      c.fillStyle = css([0.86, 0.72, 0.52], 0.9); c.beginPath(); c.arc(x - rr * 0.3, y - rr * 0.3, rr * 0.4, 0, 7); c.fill();
      c.strokeStyle = css(INK, 0.8); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, rr, 0, 7); c.stroke();
    }
  })));
}
const tubeMat = () => painted('freeze:chair-tube', () => paintMap('tube', { w: 64, h: 64 }), { rough: 0.6 });
const slatMat = () => painted('freeze:chair-slat', () => paintMap('slat', { rivets: true }), { rough: 0.6 });
const capMat = () => painted('freeze:chair-cap', () => texOf(canvas(16, 16, (c, W, H) => { c.fillStyle = css(CAP); c.fillRect(0, 0, W, H); })), { rough: 0.8 });

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const tube = (g, pts, r, seg = 20) => { const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 6, false); g.add(mesh(geo, tubeMat())); };
// a flat bar with round ends, len along x, wid along y, extruded thick along z (its UVs read the slat map once)
function slatGeo(len, wid, thick) {
  const s = new THREE.Shape(), a = len / 2 - wid / 2, q = wid / 2;
  s.moveTo(-a, -q); s.lineTo(a, -q); s.absarc(a, 0, q, -Math.PI / 2, Math.PI / 2, false); s.lineTo(-a, q); s.absarc(-a, 0, q, Math.PI / 2, 3 * Math.PI / 2, false);
  const geo = extrude(s, thick, { bevel: 0.002, curve: 4 }); geo.translate(0, 0, -thick / 2); return geo;
}

// dimensions (three axes, metres): seat top 0.45, back top 0.86, frame half-width 0.19
const X = 0.19, SEAT = 0.45, R = 0.0095;
export function bistroChair(g) {
  for (const sx of [-1, 1]) {
    const x = sx * X;
    // the back upright: from the front foot, up through the X, past the seat's rear, a gentle lean back to the top
    tube(g, [v(x, 0.0, 0.215), v(x, 0.2, 0.05), v(x, SEAT - 0.02, -0.155), v(x, 0.62, -0.19), v(x, 0.835, -0.212)], R, 28);
    // the seat leg: from the rear foot up to the seat's front edge, crossing the upright under the seat
    tube(g, [v(x, 0.0, -0.235), v(x, 0.22, -0.02), v(x, SEAT - 0.02, 0.185)], R, 12);
    // the seat side rail under the slats, front to back, and a foot cap on each foot
    g.add(mesh(new THREE.BoxGeometry(0.012, 0.022, 0.4), tubeMat(), [x, SEAT - 0.027, 0.015]));
    for (const z of [0.215, -0.235]) g.add(mesh(new THREE.CylinderGeometry(R * 1.3, R * 1.4, 0.018, 8), capMat(), [x, 0.009, z]));
    // the pivot rivet where the two tubes cross
    g.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.008, 10), slatMat(), [x + sx * 0.012, 0.215, 0.035], { rot: [0, 0, Math.PI / 2] }));
  }
  // a stretcher low between the front feet and a cross bar under the seat's front and rear
  tube(g, [v(-X, 0.075, 0.13), v(X, 0.075, 0.13)], R * 0.85, 2);
  tube(g, [v(-X, SEAT - 0.035, 0.175), v(X, SEAT - 0.035, 0.175)], R * 0.85, 2);
  tube(g, [v(-X, SEAT - 0.035, -0.145), v(X, SEAT - 0.035, -0.145)], R * 0.85, 2);
  // six seat slats, front to back, a little proud of the frame at both sides
  const S = slatGeo(0.43, 0.054, 0.011);
  for (let i = 0; i < 6; i++) g.add(mesh(S, slatMat(), [0, SEAT - 0.006, 0.175 - i * 0.066], { rot: [-Math.PI / 2, 0, 0] }));
  // two back slats, bent round the sitter's back (their ends come forward), fixed in front of the uprights
  for (const [y, z] of [[0.69, -0.183], [0.8, -0.2]]) {
    const geo = slatGeo(0.44, 0.068, 0.011), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const px = p.getX(i); p.setZ(i, p.getZ(i) + 0.32 * px * px); }
    geo.computeVertexNormals();
    g.add(mesh(geo, slatMat(), [0, y, z + 0.013], { rot: [-0.12, 0, 0] }));
  }
  return g;
}

const make = f => k => { f(k.g); settle(k.g); };
export const CHAIR = {
  'freeze/bistro-chair': { size: [0.46, 0.5, 0.86], make: make(bistroChair) },
};
