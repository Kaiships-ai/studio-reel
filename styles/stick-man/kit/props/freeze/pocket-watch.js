// The "Freeze Time" pocket watch (exp E1, 02/12): an open-face gold watch lying face up on its back, white enamel dial with
// Roman numerals, a minute track, a small seconds dial at 6 and spade hands stopped at 11:58; a fluted crown and a bow at 12
// (to the back, +y, so the dial reads upright to the camera), and a gold curb chain in a loose curl round it, from a swivel
// at the bow to a spring ring. Three axes inside (y up, front +z); the craft library's metal for the gold, a painted canvas
// for the dial. Every size in metres: case 50 mm across, 15.5 mm thick.
import * as THREE from 'three';
import { v3, mesh, lathe, metal, painted, canvas, texOf, css, once } from '../craft/index.js';

const GEO = new Map();
const cached = (k, f) => GEO.has(k) ? GEO.get(k) : GEO.set(k, f()).get(k);
const R = 0.025;                                     // case radius
const DIAL_Y = 0.0128;                               // the enamel's height
const caseGold = () => metal('pw:case', [0.88, 0.77, 0.47], { rough: 0.3, env: 0.95 });
const chainGold = () => metal('pw:chain', [0.89, 0.78, 0.48], { rough: 0.34, env: 0.95 });
const brass = () => metal('pw:bow', [0.80, 0.66, 0.38], { rough: 0.3, env: 1.1 });

const ENAMEL = [0.86, 0.84, 0.78], INKW = [0.13, 0.09, 0.10];
const ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
// the dial: 12 at the canvas top (v = 1, the back once laid flat), hands at 11:58
function dialTex() {
  return once('pw:dial', () => texOf(canvas(1024, 1024, (c, W) => {
    const C = W / 2, r = W / 2;
    const g = c.createRadialGradient(C, C * 0.9, 0, C, C, r); g.addColorStop(0, css([0.88, 0.86, 0.81])); g.addColorStop(0.85, css(ENAMEL)); g.addColorStop(1, css([0.74, 0.70, 0.62]));
    c.fillStyle = g; c.fillRect(0, 0, W, W);
    c.strokeStyle = css(INKW); c.fillStyle = css(INKW);
    // the railway minute track, a dot at each five
    c.lineWidth = 3; for (const rr of [0.905, 0.955]) { c.beginPath(); c.arc(C, C, r * rr, 0, 2 * Math.PI); c.stroke(); }
    for (let m = 0; m < 60; m++) { const a = m / 60 * 2 * Math.PI, s = Math.sin(a), k = -Math.cos(a);
      c.lineWidth = m % 5 ? 3 : 5; c.beginPath(); c.moveTo(C + s * r * 0.905, C + k * r * 0.905); c.lineTo(C + s * r * 0.955, C + k * r * 0.955); c.stroke();
      if (!(m % 5)) { c.beginPath(); c.arc(C + s * r * 0.93, C + k * r * 0.93, 7, 0, 2 * Math.PI); c.fill(); } }
    // Roman numerals, set radially (their foot to the centre), VI left out for the small seconds
    c.font = `700 ${Math.round(W * 0.125)}px "Times New Roman", Georgia, serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    ROMAN.forEach((t, i) => { if (i === 6) return; const a = i / 12 * 2 * Math.PI; c.save(); c.translate(C + Math.sin(a) * r * 0.75, C - Math.cos(a) * r * 0.75); c.rotate(a); c.scale(0.78, 1.15); c.fillText(t, 0, 0); c.restore(); });
    // the small seconds dial at 6
    const sy = C + r * 0.47, sr = r * 0.2; c.lineWidth = 3; c.beginPath(); c.arc(C, sy, sr, 0, 2 * Math.PI); c.stroke();
    for (let s = 0; s < 60; s += 5) { const a = s / 60 * 2 * Math.PI; c.beginPath(); c.moveTo(C + Math.sin(a) * sr * 0.82, sy - Math.cos(a) * sr * 0.82); c.lineTo(C + Math.sin(a) * sr, sy - Math.cos(a) * sr); c.stroke(); }
    const hand = (cx, cy, a, len, w, tail, spade) => { c.save(); c.translate(cx, cy); c.rotate(a); c.beginPath(); c.moveTo(-w / 2, tail); c.lineTo(-w * 0.32, -len * 0.7);
      if (spade) { c.lineTo(-w * 1.6, -len * 0.78); c.lineTo(0, -len); c.lineTo(w * 1.6, -len * 0.78); } else c.lineTo(0, -len);
      c.lineTo(w * 0.32, -len * 0.7); c.lineTo(w / 2, tail); c.closePath(); c.fill(); c.restore(); };
    c.fillStyle = css(INKW);
    hand(C, sy, (37 / 60) * 2 * Math.PI, sr * 0.9, 5, sr * 0.25, false);                    // seconds stopped at 37
    hand(C, C, ((11 + 58 / 60) / 12) * 2 * Math.PI, r * 0.52, 22, r * 0.1, true);            // hour: just short of XII
    hand(C, C, (58 / 60) * 2 * Math.PI, r * 0.84, 15, r * 0.12, true);                       // minute: on 58
    c.beginPath(); c.arc(C, C, 18, 0, 2 * Math.PI); c.fill();
  })));
}
const dialMat = () => painted('pw:dial', () => ({ map: dialTex() }), { rough: 0.35 });

// the case, turned: a domed back on the ground, the band, a rolled bezel over the enamel (bottom outside up, over the rim)
const CASE = [[0.001, 0], [0.012, 0.0005], [0.02, 0.002], [0.0238, 0.0045], [0.025, 0.007], [0.025, 0.0115], [0.0244, 0.0138], [0.0232, 0.0155], [0.0218, 0.0152], [0.0212, 0.0135], [0.0208, DIAL_Y - 0.0002], [0.001, DIAL_Y - 0.0002]];

// the chain's path round the watch (x right, z to the front), from the bow's swivel at the back round the left, the front
// and the right, to the spring ring at the back right
const PATH = [[-0.002, -0.042], [-0.016, -0.05], [-0.033, -0.043], [-0.041, -0.02], [-0.04, 0.008], [-0.033, 0.03], [-0.014, 0.042], [0.01, 0.043], [0.03, 0.032], [0.04, 0.01], [0.04, -0.016], [0.033, -0.034], [0.027, -0.044]];
const LINK = { r: 0.0026, tube: 0.001, pitch: 0.0033, stretch: 1.25, twist: 0.5 };

export function pocketWatch(g) {
  const G = cached('pw', () => ({
    body: lathe(CASE, 40),
    dial: new THREE.CircleGeometry(0.0209, 40).rotateX(-Math.PI / 2),
    crown: new THREE.CylinderGeometry(0.0042, 0.0042, 0.0058, 14),
    neck: new THREE.CylinderGeometry(0.0022, 0.0026, 0.004, 10),
    bow: new THREE.TorusGeometry(0.0085, 0.0011, 6, 28).rotateX(Math.PI / 2),
    link: new THREE.TorusGeometry(LINK.r, LINK.tube, 4, 6).rotateX(Math.PI / 2),
    hub: new THREE.CylinderGeometry(0.0011, 0.0011, 0.0006, 10),
    swivel: new THREE.TorusGeometry(0.003, 0.0009, 4, 12).rotateX(Math.PI / 2),
    spring: new THREE.TorusGeometry(0.0055, 0.0013, 6, 20).rotateX(Math.PI / 2),
  }));
  g.add(mesh(G.body, caseGold(), [0, 0, 0], { name: 'watch:case' }));
  g.add(mesh(G.dial, dialMat(), [0, DIAL_Y, 0], { name: 'watch:dial', shadow: false }));
  g.add(mesh(G.hub, caseGold(), [0, DIAL_Y + 0.0003, 0], { name: 'watch:hub' }));
  // the pendant at 12 (the back): neck, fluted crown on its side, the bow lying flat round it
  const cy = 0.0072;
  g.add(mesh(G.neck, brass(), [0, cy, -(R + 0.0015)], { rot: [Math.PI / 2, 0, 0], name: 'watch:neck' }));
  g.add(mesh(G.crown, brass(), [0, cy, -(R + 0.0062)], { rot: [Math.PI / 2, 0, 0], name: 'watch:crown' }));
  g.add(mesh(G.bow, brass(), [0, 0.0058, -(R + 0.0052)], { rot: [-0.35, 0, 0], s: [1.12, 1, 1.05], name: 'watch:bow' }));
  // the chain: curb links along the path at an even pitch, each turned along the path and twisted the other way to its neighbour
  const curve = new THREE.CatmullRomCurve3(PATH.map(([x, z]) => v3(x, 0, z)), false, 'centripetal'), n = Math.floor(curve.getLength() / LINK.pitch);
  const C = chainGold(), half = LINK.r * Math.sin(LINK.twist) + LINK.tube;
  for (let i = 0; i <= n; i++) {
    const u = i / n, p = curve.getPointAt(u), t = curve.getTangentAt(u), tw = (i % 2 ? 1 : -1) * LINK.twist;
    const x = mesh(G.link, C, [p.x, half + 0.0002, p.z], { s: [LINK.stretch, 1, 1], name: 'watch:chain' });
    x.rotation.order = 'YXZ'; x.rotation.set(tw, Math.atan2(-t.z, t.x), 0); g.add(x);
  }
  const a = curve.getPointAt(0), b = curve.getPointAt(1);
  g.add(mesh(G.swivel, brass(), [a.x, 0.0012, a.z + 0.002], { s: [1, 1, 1.5], name: 'watch:swivel' }));
  g.add(mesh(G.spring, chainGold(), [b.x + 0.003, 0.0014, b.z - 0.004], { name: 'watch:spring-ring' }));
}
