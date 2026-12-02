// "Freeze Time" props: a brown coir doormat (order E5), 0.75 x 0.45 m, 1.8 cm thick, rubber edged, with a border of
// diamond holes painted in a lattice round a plain centre (the top and bottom rows cut to triangles at the band's
// outer edge, as on the reference mat). Same contract as built.js BUILT: Blender metres, origin bottom centre, front to -y,
// three axes inside (y up). The coir is a painted map whose canvas, drawn as a height map, is its normal map.
import * as THREE from 'three';
import { rng } from '#engine/rng.js';
import { canvas, texOf, normalFrom, once, painted, flat, mesh, extrude, settle } from '../craft/index.js';

const W = 0.75, D = 0.45, H = 0.018, R = 0.03, RIM = 0.014;
const A = 0.0325, NI = 20, NJ = 10, ROWS = 3, HOLE = 0.56 * A;   // the lattice: step A, NI x NJ steps, a band ROWS deep

// a rounded rectangle path w x d about the origin, its corners radius r
function rounded(p, w, d, r, hole = false) {
  const x = w / 2, y = d / 2, pts = [[x - r, -y, x, -y, x, -y + r], [x, y - r, x, y, x - r, y], [-x + r, y, -x, y, -x, y - r], [-x, -y + r, -x, -y, -x + r, -y]];
  const seq = hole ? [...pts].reverse().map(([a, b, cx, cy, e, f]) => [e, f, cx, cy, a, b]) : pts;
  p.moveTo(seq[3][4], seq[3][5]);
  for (const [a, b, cx, cy, e, f] of seq) { p.lineTo(a, b); p.quadraticCurveTo(cx, cy, e, f); }
  return p;
}
// the holes: lattice points (i + j even) in the band, each a polygon [[x, y], ..] in metres about the mat's centre; a point
// on the long sides' outer row is cut to a triangle pointing in, as on the reference mat
function holes() {
  const out = [], x0 = -NI * A / 2, y0 = -NJ * A / 2, r = HOLE;
  for (let i = 0; i <= NI; i++) for (let j = 0; j <= NJ; j++) {
    if ((i + j) % 2) continue;
    if (!(i < ROWS || i > NI - ROWS || j < ROWS || j > NJ - ROWS)) continue;
    const x = x0 + i * A, y = y0 + j * A;
    out.push(j === 0 ? [[x - r, y], [x, y + r], [x + r, y]] : j === NJ ? [[x + r, y], [x, y - r], [x - r, y]] : [[x, y - r], [x - r, y], [x, y + r], [x + r, y]]);
  }
  return out;
}
// coir over the whole slab (its UVs span it once): a warm brown ground of short crossing bristles, lighter and darker
// fibres, a few loose straws, and the lattice of holes painted in the pale grey of the ground under them with a shaded
// lip. Painted, not cut: the stage inks every prop edge in screen space, and at review size an inked 3 cm hole is a black
// blob (dailies r1, r2). The same strokes in grey make the height map (fibres raised, the holes deep), so a lamp catches
// each hole's edge.
const CW = W - 2 * RIM, CD = D - 2 * RIM;
function coir() {
  return once('freeze:coir', () => {
    const S = 1024, T = Math.round(S * CD / CW), k = S / CW, P = ([x, y]) => [S / 2 + x * k, T / 2 - y * k];
    const draw = (c, tone) => {
      const r = rng(5107);
      c.fillStyle = tone ? '#5a5a5a' : 'rgb(104,84,64)'; c.fillRect(0, 0, S, T); c.lineCap = 'round';
      for (let i = 0; i < 30; i++) { const g = r(); c.fillStyle = tone ? `rgba(${g > 0.5 ? '160,160,160' : '70,70,70'},0.18)` : (g > 0.5 ? 'rgba(136,110,80,0.22)' : 'rgba(86,68,50,0.22)');
        c.beginPath(); c.ellipse(r() * S, r() * T, 40 + 90 * r(), 25 + 60 * r(), r() * 3, 0, 7); c.fill(); }
      for (let i = 0; i < 11000; i++) {
        const x = r() * S, y = r() * T, l = 4 + 9 * r(), an = r() * Math.PI, q = r();
        const col = q < 0.45 ? [136, 110, 82] : q < 0.8 ? [80, 63, 47] : [152, 126, 94];
        c.strokeStyle = tone ? (q >= 0.45 && q < 0.8 ? 'rgba(40,40,40,0.55)' : 'rgba(225,225,225,0.55)') : `rgba(${col.join(',')},0.6)`;
        c.lineWidth = 1 + 1.5 * r(); c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * Math.cos(an), y + l * Math.sin(an)); c.stroke();
      }
      for (let i = 0; i < 50; i++) { const x = r() * S, y = r() * T, l = 18 + 24 * r(), an = r() * Math.PI;   // loose straws
        c.strokeStyle = tone ? 'rgba(240,240,240,0.7)' : 'rgba(170,138,94,0.75)'; c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * Math.cos(an), y + l * Math.sin(an)); c.stroke(); }
      for (const h of holes()) {
        const pts = h.map(P), path = () => { c.beginPath(); c.moveTo(...pts[0]); for (const p of pts.slice(1)) c.lineTo(...p); c.closePath(); };
        if (tone) { path(); c.fillStyle = '#101010'; c.fill(); continue; }
        path(); c.fillStyle = 'rgb(158,160,156)'; c.fill();                       // the ground seen through
        c.save(); path(); c.clip(); c.lineWidth = 7; c.strokeStyle = 'rgba(88,84,80,0.55)'; c.beginPath();   // the lip's shade on its far side
        c.moveTo(pts[0][0] - 4, pts[0][1] - 4); for (const p of pts.slice(1)) c.lineTo(p[0] - 4, p[1] - 4); c.closePath(); c.stroke(); c.restore();
        path(); c.lineWidth = 2; c.strokeStyle = 'rgba(70,54,40,0.8)'; c.stroke(); // the cut coir edge
      }
    };
    return { map: texOf(canvas(S, T, c => draw(c, false))), normal: normalFrom(canvas(S, T, c => draw(c, true)), 1.6) };
  });
}

// the mat in three axes: the coir slab cut with the lattice, inside a rubber rim a hair higher, both lying in x/z
function doormat(g) {
  const lie = geo => { geo.rotateX(-Math.PI / 2); return geo; };
  const body = rounded(new THREE.Shape(), CW, CD, R - RIM);
  const slab = lie(extrude(body, H - 0.004, { bevel: 0.0015, curve: 4 })); slab.translate(0, 0.0015, 0);
  const coirMat = painted('freeze:coir', coir, { rough: 0.97, relief: 0.7 });
  g.add(mesh(slab, coirMat, [0, 0, 0], { name: 'doormat:coir' }));
  const ring = rounded(new THREE.Shape(), W, D, R); ring.holes.push(rounded(new THREE.Path(), CW, CD, R - RIM, true));
  const rim = lie(extrude(ring, H - 0.003, { bevel: 0.0015, curve: 4 })); rim.translate(0, 0.0015, 0);
  g.add(mesh(rim, flat('freeze:rubber', [0.42, 0.35, 0.29], { rough: 0.7 }), [0, 0, 0], { name: 'doormat:rim' }));
}

const make = f => k => { f(k.g); settle(k.g); };
export const DOORMAT = {
  'freeze/doormat': { size: [W, D, H], make: make(doormat) },
};
