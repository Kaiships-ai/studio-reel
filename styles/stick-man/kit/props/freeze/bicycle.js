// "Freeze Time" (an empty autumn street where time stopped): a city bicycle parked upright on its kickstand. Same contract as
// built.js BUILT (Blender metres, origin bottom centre; a vehicle points +x, its drive side to the camera at -y); built.js
// freeze/index.js gathers it. Toon materials via tm(), colours linear inside the valuegate band.
//   freeze/bicycle  a white step-through frame (a low swooping down tube and a second tube to the seat tube), 28" wheels with
//                   charcoal tyres, silver rims and 28 spokes each, white mudguards, a swept-back bar with grips and a bell, a
//                   black sprung saddle, a white chain guard over the chainring, a silver rear rack with a red light, a front
//                   lamp, a kickstand on the left (+y) side down to the floor
import * as THREE from 'three';
import { B } from '#engine/look.js';
import { tm } from '#kit/sets/dress.js';

const C = {
  frame: [0.74, 0.73, 0.69], tyre: [0.062, 0.062, 0.066], rim: [0.62, 0.64, 0.66], spoke: [0.55, 0.57, 0.60],
  steel: [0.42, 0.44, 0.47], saddle: [0.07, 0.065, 0.06], grip: [0.08, 0.075, 0.07], red: [0.72, 0.10, 0.07],
  lamp: [0.74, 0.70, 0.52], chain: [0.20, 0.21, 0.23],
};
const R_WHEEL = 0.35, AX = 0.53, AZ = R_WHEEL;     // axles at x = +-0.53, wheel outer radius 0.35: 1.76 m long

const mesh = (g, geo, c, { ink = true, at = null } = {}) => {
  const x = new THREE.Mesh(geo, tm(c)); if (at) x.position.copy(B(...at)); x.castShadow = x.receiveShadow = true; if (!ink) x.userData.noInk = true; g.add(x); return x;
};
// a tube along a smooth curve through Blender points
const curve = (g, pts, r, c, o = {}) => mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => B(...p))), o.n || 12, r, o.seg || 6, false), c, o);
// a ring in the bike's plane (Blender x-z) at y, round its centre: a tyre, a rim, a chainring
const ring = (g, at, R, t, c, { rs = 8, ts = 40, arc = Math.PI * 2, rot = 0, ink = true, sy = 1 } = {}) => {
  const x = mesh(g, new THREE.TorusGeometry(R, t, rs, ts, arc), c, { at, ink }); x.rotation.z = rot; x.scale.z = sy; return x;
};
// an open curved strip (a mudguard): radius R, w wide across the wheel, from angle a0 for arc radians (0 = +x, up = +pi/2)
const strip = (g, at, R, w, a0, arc, c) => {
  const geo = new THREE.CylinderGeometry(R, R, w, 28, 1, true, 0, arc), x = mesh(g, geo, c, { at });
  x.material = tm(c, { side: THREE.DoubleSide }); x.rotation.x = Math.PI / 2;     // its axis across the wheel; theta 0 then lies at -90 deg
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), a0 + Math.PI / 2);
  x.quaternion.premultiply(q); return x;
};

function wheel(k, cx) {
  const g = k.g, at = [cx, 0, AZ];
  ring(g, at, R_WHEEL - 0.024, 0.024, C.tyre, { rs: 6, ts: 36 });                         // tyre
  ring(g, at, R_WHEEL - 0.05, 0.011, C.rim, { rs: 4, ts: 36, sy: 1.6 });                  // rim, a little deeper across
  mesh(g, new THREE.CylinderGeometry(0.022, 0.022, 0.1, 10), C.steel, { at }).rotation.x = Math.PI / 2;   // hub
  for (let i = 0; i < 28; i++) {                                                          // spokes, laced from both flanges
    const a = i / 28 * Math.PI * 2, side = i % 2 ? 0.032 : -0.032, a2 = a + (i % 4 < 2 ? 0.18 : -0.18), rr = R_WHEEL - 0.058;
    const A = B(cx + 0.02 * Math.cos(a2), side, AZ + 0.02 * Math.sin(a2)), E = B(cx + rr * Math.cos(a), 0, AZ + rr * Math.sin(a)), d = E.clone().sub(A);
    const x = mesh(g, new THREE.CylinderGeometry(0.0022, 0.0022, d.length(), 3, 1, true), C.spoke, { ink: false });   // open thin rod, no ink
    x.position.copy(A).add(E).multiplyScalar(0.5); x.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); x.castShadow = false;
  }
}

function make(k) {
  const g = k.g, F = C.frame, r = 0.019;
  const BB = [-0.07, 0, 0.29], ST = [-0.2, 0, 0.84], HTt = [0.36, 0, 0.9], HTb = [0.42, 0, 0.66];
  wheel(k, -AX); wheel(k, AX);

  // frame: head tube, seat tube, the low swoop to the bottom bracket, the second tube to the seat tube, stays
  k.tube(HTb, HTt, 0.024, F, 12);
  k.tube(BB, ST, r, F, 10);
  curve(g, [[0.41, 0, 0.7], [0.3, 0, 0.5], [0.12, 0, 0.33], [-0.03, 0, 0.29], BB], 0.024, F);
  curve(g, [[0.385, 0, 0.8], [0.25, 0, 0.66], [0.02, 0, 0.55], [-0.155, 0, 0.6]], 0.016, F);
  for (const y of [-0.055, 0.055]) {
    curve(g, [[BB[0], 0, BB[2]], [-0.3, y * 0.8, 0.31], [-AX, y, AZ]], 0.011, F, { n: 10 });      // chain stays
    curve(g, [[-0.19, 0, 0.78], [-0.36, y * 0.8, 0.57], [-AX, y, AZ]], 0.01, F, { n: 10 });       // seat stays
  }
  k.cyl(BB, 0.03, 0.12, F, { axis: 'y', seg: 12 });                                                // bottom bracket shell
  // fork: crown, two legs bent forward to the axle
  k.box([0.4, -0.06, 0.62], [0.46, 0.06, 0.66], F);
  for (const y of [-0.052, 0.052]) curve(g, [[0.43, y, 0.63], [0.475, y, 0.48], [AX, y, AZ]], 0.011, F, { n: 10 });

  // mudguards (white), stays to the axles
  strip(g, [AX, 0, AZ], R_WHEEL + 0.022, 0.06, Math.PI * 0.08, Math.PI * 0.95, F);
  strip(g, [-AX, 0, AZ], R_WHEEL + 0.022, 0.06, Math.PI * 0.12, Math.PI * 1.05, F);
  for (const y of [-0.04, 0.04]) { k.tube([AX, y, AZ], [AX + 0.3, y * 0.9, AZ + 0.17], 0.003, C.steel, 4); k.tube([-AX, y, AZ], [-AX - 0.31, y * 0.9, AZ + 0.15], 0.003, C.steel, 4); }

  // drivetrain on the drive side (-y): chainring, crank arms, pedals, chain, the white chain guard over it
  ring(g, [BB[0], -0.075, BB[2]], 0.095, 0.007, C.steel, { rs: 4, ts: 28 });
  ring(g, [-AX, -0.06, AZ], 0.04, 0.005, C.steel, { rs: 4, ts: 16 });
  k.tube([BB[0], -0.085, BB[2]], [BB[0] + 0.06, -0.09, BB[2] - 0.16], 0.011, C.steel, 6);
  k.tube([BB[0], 0.075, BB[2]], [BB[0] - 0.06, 0.08, BB[2] + 0.16], 0.011, C.steel, 6);
  k.box([BB[0] + 0.02, -0.2, BB[2] - 0.18], [BB[0] + 0.1, -0.1, BB[2] - 0.15], C.chain);
  k.box([BB[0] - 0.1, 0.1, BB[2] + 0.145], [BB[0] - 0.02, 0.2, BB[2] + 0.175], C.chain);
  for (const z of [0.1, -0.1]) k.tube([BB[0], -0.07, BB[2] + z * 0.95], [-AX, -0.06, AZ + z * 0.4], 0.004, C.chain, 4);
  {
    const s = new THREE.Shape(), x0 = BB[0] + 0.13, x1 = -AX + 0.02;                              // side view (x, z) of the guard
    s.moveTo(x0, BB[2] + 0.01); s.quadraticCurveTo(x0 + 0.01, BB[2] + 0.125, BB[0], BB[2] + 0.13);
    s.lineTo(x1, AZ + 0.065); s.quadraticCurveTo(x1 - 0.06, AZ + 0.03, x1 - 0.03, AZ - 0.005); s.lineTo(x1 + 0.02, AZ + 0.025);
    s.lineTo(BB[0] - 0.02, BB[2] + 0.07); s.quadraticCurveTo(BB[0] + 0.07, BB[2] + 0.06, x0 - 0.03, BB[2] + 0.01); s.closePath();
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 1, curveSegments: 8 });
    mesh(g, geo, F).position.z = 0.088;                                                       // three z = -Blender y: the guard at y = -0.088..-0.106
  }

  // seat post, sprung saddle (black), its two springs
  k.tube([-0.19, 0, 0.8], [-0.245, 0, 0.95], 0.013, C.rim, 8);
  k.box([-0.29, -0.012, 0.945], [-0.18, 0.012, 0.96], C.steel);
  for (const y of [-0.06, 0.06]) k.cyl([-0.33, y, 0.962], 0.016, 0.04, C.steel, { seg: 8 });
  {
    const s = new THREE.Shape(), o = [[-0.385, 0.075], [-0.345, 0.108], [-0.275, 0.1], [-0.2, 0.052], [-0.14, 0.03], [-0.112, 0]];   // top view, half
    s.moveTo(-0.392, 0); s.splineThru([...o, ...o.slice(0, -1).reverse().map(([x, y]) => [x, -y]), [-0.392, 0]].map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.006, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.016, bevelSegments: 3, curveSegments: 4 });
    const m = mesh(g, geo, C.saddle); m.rotation.x = -Math.PI / 2; m.position.y = 0.976;          // shape y -> Blender y, its depth up
  }

  // stem, swept-back bar, grips, brake levers, bell
  k.tube(HTt, [0.355, 0, 1.0], 0.014, C.rim, 8);
  for (const y of [-1, 1]) curve(g, [[0.355, 0, 1.0], [0.34, 0.12 * y, 1.005], [0.3, 0.215 * y, 1.015], [0.25, 0.265 * y, 1.02], [0.2, 0.28 * y, 1.02]], 0.011, C.rim, { n: 14 });
  for (const y of [-1, 1]) {
    k.tube([0.23, 0.276 * y, 1.02], [0.12, 0.285 * y, 1.02], 0.017, C.grip, 10);
    k.tube([0.27, 0.25 * y, 1.02], [0.21, 0.21 * y, 1.0], 0.005, C.steel, 4);
  }
  k.sph([0.3, -0.17, 1.03], 0.025, C.rim, { sz: 0.7, seg: 12 });

  // rear rack (silver): platform rails over the rear wheel, struts to the axle and the seat stays; red light and reflector
  for (const y of [-0.065, 0.065]) {
    k.tube([-0.3, y, 0.76], [-0.84, y, 0.76], 0.007, C.rim, 6);
    k.tube([-0.78, y, 0.76], [-AX - 0.02, y * 1.05, AZ + 0.02], 0.007, C.rim, 6);
    k.tube([-0.62, y, 0.76], [-AX + 0.04, y * 1.05, AZ + 0.02], 0.006, C.rim, 6);
    k.tube([-0.3, y, 0.76], [-0.22, y * 0.5, 0.74], 0.006, C.rim, 6);
  }
  for (const x of [-0.82, -0.7, -0.58, -0.46, -0.34]) k.tube([x, -0.065, 0.762], [x, 0.065, 0.762], 0.005, C.rim, 5);
  k.box([-0.865, -0.035, 0.705], [-0.84, 0.035, 0.75], C.red);
  k.box([-0.9, -0.03, 0.62], [-0.893, 0.03, 0.66], C.red);

  // front lamp on the fork crown
  k.box([0.45, -0.012, 0.66], [0.49, 0.012, 0.68], C.steel);
  k.cyl([0.51, 0, 0.69], 0.035, 0.06, C.lamp, { axis: 'x', seg: 12 });

  // kickstand on the left (+y) side, down to the floor
  k.tube([-0.2, 0.05, 0.3], [-0.36, 0.2, 0.012], 0.011, C.steel, 6);
  k.box([-0.39, 0.18, 0], [-0.33, 0.22, 0.012], C.steel);
}

export const BICYCLE = {
  'freeze/bicycle': { size: [1.82, 0.6, 1.04], make },
};
