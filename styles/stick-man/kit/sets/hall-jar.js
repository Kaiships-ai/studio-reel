// Inside rick's seismoscope jar (p1q all-out lane A2, 02/12): a round chamber of cut stone with wall lamps round it, a floor
// cut in rings, a ring track near the floor studded with gold, eight iron rods from the pendulum's collar out to the wall,
// each with a gold sleeve and a gold catch at its end; the pendulum itself (an iron rod, a gold urn bob) hangs in a group the
// film gives, so the film's own swing keeps driving it. Blender metres, the chamber's axis at [cx, cy].
//   jarInterior(K, { r: 3.2, floor: -1, top: 5, rodZ: -0.6, rise: 0.55, collarR: 0.4 }) -> { lamps, rods }
//   pendulumIn(K, group, { length: 5.1 })   the rod and bob into the film's swinging group (its origin at the pivot, y down)
import * as THREE from 'three';
import { B } from './kit.js';
import { builtGroup } from '../props/built.js';
import { stoneBlocks } from '../props/hall/paint.js';
import { canvas, texOf, css, INK, once, metal, painted, glowMat, markGlow } from '../props/hall/lib.js';
import { glowTex } from '../props/hall/paint.js';

const gold = () => metal('gold:plain', [0.82, 0.62, 0.24], { rough: 0.3 });
const iron = () => metal('jar:iron', [0.24, 0.22, 0.22], { rough: 0.45, metalness: 0.6, env: 0.8 });
// the floor: pale stone cut in rings and radial joints, a dark groove where the track runs
function floorTex() {
  return once('jarfloor', () => texOf(canvas(1024, 1024, (c, w, h) => {
    const cx = w / 2, cy = h / 2; c.fillStyle = css([0.5, 0.48, 0.46]); c.fillRect(0, 0, w, h);
    for (let k = 7; k >= 0; k--) { const R = (k + 1) / 8 * w / 2; c.fillStyle = css([0.48 + 0.05 * (k % 2), 0.46 + 0.05 * (k % 2), 0.44 + 0.045 * (k % 2)]); c.beginPath(); c.arc(cx, cy, R, 0, 7); c.fill();
      c.strokeStyle = css(INK, 0.55); c.lineWidth = 3; c.stroke();
      const n = 6 + 4 * k; for (let i = 0; i < n; i++) { const a = (i + 0.5 * (k % 2)) / n * Math.PI * 2, r0 = k / 8 * w / 2; c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); c.stroke(); } }
    c.fillStyle = 'rgba(255,246,228,0.1)'; for (let i = 0; i < 400; i++) { const a = i * 2.4, r = (i * 37 % 500); c.beginPath(); c.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3 + (i % 5), 0, 7); c.fill(); }
  })));
}
// the wall: cut stone inside a round chamber (the map tiles round it and up it)
function wallGeo(r, h, tile = 2) {
  const g = new THREE.CylinderGeometry(r, r, h, 64, 1, true), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 * Math.PI * r / tile, uv.getY(i) * h / tile);
  return g;
}
const M = (geo, m, at, parent, o = {}) => { const x = new THREE.Mesh(geo, m); x.position.copy(B(...at)); if (o.q) x.quaternion.copy(o.q); x.castShadow = o.shadow ?? true; x.receiveShadow = true; parent.add(x); return x; };

export function jarInterior(K, { cx = 0, cy = 0, r = 3.2, floor = -1.0, top = 5, rodZ = -0.6, rise = 0.55, collarR = 0.4, rods = 8, lamps = 6, ringR = 2.3, parent = K.root } = {}) {
  const g = new THREE.Group(); parent.add(g); const out = { lamps: [], rods: [] };
  const wall = painted('stone:jarwall', () => stoneBlocks({ base: [0.6, 0.57, 0.54], rows: 3, cols: 2, seed: 61 }), { rough: 0.9, side: THREE.BackSide });
  M(wallGeo(r, top - floor), wall, [cx, cy, (top + floor) / 2], g, { shadow: false });
  const fl = painted('jar:floor', () => ({ map: floorTex() }), { rough: 0.9 });
  M(new THREE.CircleGeometry(r, 64).rotateX(-Math.PI / 2), fl, [cx, cy, floor + 0.002], g, { shadow: false });
  M(new THREE.TorusGeometry(r - 0.03, 0.06, 8, 64).rotateX(Math.PI / 2), painted('stone:jarwall-base', () => stoneBlocks({ base: [0.5, 0.47, 0.45], rows: 1, cols: 1, seed: 62 }), { rough: 0.9 }), [cx, cy, floor + 0.05], g);
  // the ring track near the floor, gold studs on it
  M(new THREE.TorusGeometry(ringR, 0.045, 8, 96).rotateX(Math.PI / 2), iron(), [cx, cy, floor + 0.08], g);
  const stud = new THREE.SphereGeometry(0.04, 8, 6);
  for (let i = 0; i < 32; i++) { const a = i / 32 * Math.PI * 2; M(stud, gold(), [cx + Math.cos(a) * ringR, cy + Math.sin(a) * ringR, floor + 0.13], g); }
  // the rods: from the collar out to the wall, rising a little, a gold sleeve at their middle and a gold catch at the wall
  const up = new THREE.Vector3(0, 1, 0), rodGeo = new THREE.CylinderGeometry(0.035, 0.035, 1, 10), slv = new THREE.CylinderGeometry(0.075, 0.075, 0.42, 12), catchG = new THREE.BoxGeometry(0.18, 0.3, 0.18);
  for (let i = 0; i < rods; i++) {
    const a = i / rods * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), A = B(cx + c * collarR, cy + s * collarR, rodZ), E = B(cx + c * (r - 0.12), cy + s * (r - 0.12), rodZ + rise), d = E.clone().sub(A), L = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(up, d.clone().normalize());
    const rod = new THREE.Mesh(rodGeo, iron()); rod.scale.set(1, L, 1); rod.position.copy(A).addScaledVector(d, 0.5); rod.quaternion.copy(q); rod.castShadow = true; g.add(rod);
    const sl = new THREE.Mesh(slv, gold()); sl.position.copy(A).addScaledVector(d, 0.55); sl.quaternion.copy(q); sl.castShadow = true; g.add(sl);
    const ct = new THREE.Mesh(catchG, gold()); ct.position.copy(E); ct.rotation.y = a; g.add(ct);
    out.rods.push({ rod, sleeve: sl });
  }
  // wall lamps: an iron bracket, a gold cup, a soft lit globe and a glow round it
  const glob = new THREE.SphereGeometry(0.16, 16, 12), lampM = new THREE.MeshBasicMaterial({ color: new THREE.Color().setRGB(1, 0.92, 0.72, THREE.SRGBColorSpace), toneMapped: false });
  lampM.userData.noToon = true; lampM.userData.light = true;
  const halo = glowMat('glow', glowTex(), { opacity: 0.85 }), plane = new THREE.PlaneGeometry(1, 1), cup = new THREE.CylinderGeometry(0.14, 0.08, 0.12, 14), arm = new THREE.BoxGeometry(0.06, 0.06, 0.4);
  for (let i = 0; i < lamps; i++) {
    const a = (i + 0.5) / lamps * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), z = top - 1.6, at = [cx + c * (r - 0.3), cy + s * (r - 0.3), z];
    markGlow(M(glob, lampM, at, g, { shadow: false })); M(cup, gold(), [at[0], at[1], z - 0.15], g);
    const br = M(arm, iron(), [cx + c * (r - 0.12), cy + s * (r - 0.12), z - 0.2], g); br.rotation.y = a + Math.PI / 2;
    const hl = markGlow(M(plane, halo, at, g, { shadow: false })); hl.scale.setScalar(1.3); hl.onBeforeRender = (_r, _s, cam) => hl.quaternion.copy(cam.quaternion);
    out.lamps.push(at);
  }
  return out;
}
// the pendulum into the film's swinging group (origin at the pivot, three y down the rod): an iron rod, the gold urn bob
export function pendulumIn(K, group, { length = 5.1, s = 1.3 } = {}) {
  const p = builtGroup('hall/pendulum'); p.scale.setScalar(s); p.position.set(0, -length - 0.25 * s, 0); group.add(p);   // the bob's middle on the old bob
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, length, 10), iron()); rod.position.y = -length / 2; rod.castShadow = true; group.add(rod);
  return p;
}
