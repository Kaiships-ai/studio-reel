// rick-remix matrix fixes (p1q matrix, 01/12): small opt-in fixes for the top red cells of MATRIX.md, each tested blind on
// 1-2 shots. Off by default: with no ?try= flag the film renders as b1a left it. Switches (acts.js READ):
//   CAP:1    word captions on (A Lời × 6 Xuất phim): the kit's own captions (engine/captions.js, mode 'word') from rick's words
//   HAT:1    period hats as stand-ins (C Nhân vật × 3 Dàn dựng): a flat bead crown for the emperor, a helmet with a red knob for the guards
//   PAINT:1  painted surfaces + the kit's toon ramp and ink on the set (B Nơi chốn × 6 Xuất phim): gate and night street
//   FRAME:1  SH170 framed as rick (D Chuyển động × 3 Dàn dựng): the near guard big at lower right, the walk running to the tower
//   SMOKE:1  SH200 soft smoke column and rubble (D Chuyển động × 4 Diễn & quay) in place of the kit smoke's inked balls
import * as THREE from 'three';
import { tex, rng } from '/styles/stick-man/kit/sets/kit.js';
import { solid, lathe, W_M, HEAD_H, toon } from '/styles/stick-man/kit/film.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
export const FIX = Object.fromEntries((QS.get('try') || '').split(',').filter(Boolean).map(x => x.split(':')).filter(([k]) => ['CAP', 'HAT', 'PAINT', 'FRAME', 'SMOKE'].includes(k)).map(([k, v]) => [k, v !== '0']));

// ---- HAT: hair-slot builders (engine/cast.js builds hair and hats round the head centre, y up); same recipe as kit/cast/extras.js
const W = W_M, HA = 0.5 * W, HB = 0.5 * HEAD_H * W, INK_T = 0.036 * W, DEG = Math.PI / 180;
const ink = (geo, mat) => solid(geo, mat, INK_T);
const flat = col => toon(col, { shade: [0.80, 0.76, 0.92], sheen: 0.1, rough: 0.8, rim: 0.15 });
const dome = (lat0, out) => { const pr = [[0, -0.2 * W]]; for (let i = 0; i <= 16; i++) { const la = (lat0 + (90 - lat0) * i / 16) * DEG; pr.push([(HA + out) * Math.cos(la), (HB + out) * Math.sin(la)]); } return lathe(pr, 48); };
const band = (la0, la1, out, h) => { const p = []; for (let i = 0; i <= 6; i++) { const la = (la0 + (la1 - la0) * i / 6) * DEG; p.push([(HA + out) * Math.cos(la), (HB + out) * Math.sin(la)]); } p.push([HA * Math.cos(la1 * DEG), HB * Math.sin(la1 * DEG)], [HA * Math.cos(la0 * DEG), HB * Math.sin(la0 * DEG)], p[0]); return lathe(p, 48); };
// the emperor's flat crown: a black cap, a flat black board with a gold rim on top, short bead strings at its front and back edge
export function crown(black = [0.06, 0.05, 0.07], gold = [0.85, 0.6, 0.18], bead = [0.75, 0.1, 0.1]) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -6 * DEG;
    g.add(ink(dome(28, 0.03 * W), flat(black)));
    const tube = ink(new THREE.CylinderGeometry(0.22 * W, 0.26 * W, 0.1 * W, 32), flat(black)); tube.position.set(0, HB + 0.03 * W, 0); g.add(tube);
    const rim = ink(new THREE.BoxGeometry(1.3 * W, 0.03 * W, 0.78 * W), flat(gold)); rim.position.set(0, HB + 0.08 * W, 0); g.add(rim);
    const board = ink(new THREE.BoxGeometry(1.24 * W, 0.045 * W, 0.72 * W), flat(black)); board.position.set(0, HB + 0.11 * W, 0); g.add(board);
    for (const sz of [-1, 1]) for (let i = 0; i < 7; i++) for (let k = 0; k < 3; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.028 * W, 10, 8), flat(k % 2 ? gold : bead));
      b.position.set(-0.54 * W + i * 0.18 * W, HB + 0.05 * W - k * 0.06 * W, sz * 0.37 * W); g.add(b);
    }
    return g;
  }, { part: 'rrCrown', params: { black, gold, bead } });
}
// the guards' helmet: a grey dome down to the ears, a gold band on the brow with a red jewel, a red knob and tuft on top
export function helmet(grey = [0.36, 0.38, 0.43], gold = [0.85, 0.6, 0.18], red = [0.78, 0.1, 0.08]) {
  return Object.assign(() => {
    const g = new THREE.Group(); g.rotation.x = -4 * DEG;
    g.add(ink(dome(4, 0.05 * W), flat(grey)));
    g.add(ink(band(4, 18, 0.075 * W), flat(gold)));
    const jewel = ink(new THREE.SphereGeometry(0.05 * W, 14, 10), flat(red)); jewel.position.set(0, HB * Math.sin(11 * DEG) + 0.01 * W, HA + 0.08 * W); g.add(jewel);
    for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, r = ink(new THREE.SphereGeometry(0.022 * W, 8, 6), flat(grey.map(c => c * 0.8))); r.position.set((HA + 0.05 * W) * Math.cos(28 * DEG) * Math.sin(a), (HB + 0.05 * W) * Math.sin(28 * DEG), (HA + 0.05 * W) * Math.cos(28 * DEG) * Math.cos(a)); g.add(r); }
    const knob = ink(new THREE.SphereGeometry(0.07 * W, 14, 10), flat(gold)); knob.position.set(0, HB + 0.08 * W, 0); g.add(knob);
    const tuft = ink(new THREE.ConeGeometry(0.09 * W, 0.2 * W, 16), flat(red)); tuft.position.set(0, HB + 0.2 * W, 0); g.add(tuft);
    return g;
  }, { part: 'rrHelmet', params: { grey, gold, red } });
}

// ---- PAINT: painted canvas surfaces (hand-drawn block edges, brush tone, dabs of light), and the set handed to the kit's toon + ink
const rgb = (c, k = 1) => `rgb(${Math.round(255 * Math.min(1, c[0] * k))},${Math.round(255 * Math.min(1, c[1] * k))},${Math.round(255 * Math.min(1, c[2] * k))})`;
function strokes(g, w, h, r, c, n, a, len) { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = len * (0.5 + r()), ang = (r() - 0.5) * 0.6; g.strokeStyle = r() > 0.5 ? `rgba(255,248,230,${a * r()})` : `rgba(40,25,15,${a * r()})`; g.lineWidth = 2 + r() * 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 6, x + l * Math.cos(ang), y + l * Math.sin(ang)); g.stroke(); } }
// stone blocks: each block its own tone, a wobbly dark ink edge, a lit top edge, a few cracks
export const paintStone = (c, { rows = 8, cols = 4, seed = 9, repeat } = {}) => tex(1024, 1024, (g, w, h) => {
  const r = rng(seed), bh = h / rows, bw = w / cols; g.fillStyle = rgb(c, 0.55); g.fillRect(0, 0, w, h);
  for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) {
    const x = i * bw + (j % 2) * bw / 2 + 4, y = j * bh + 4, ww = bw - 8, hh = bh - 8, k = 0.82 + 0.3 * r();
    const gr = g.createLinearGradient(0, y, 0, y + hh); gr.addColorStop(0, rgb(c, k * 1.12)); gr.addColorStop(1, rgb(c, k * 0.86)); g.fillStyle = gr;
    g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + ww - 5, y + r() * 3); g.quadraticCurveTo(x + ww, y, x + ww, y + 6); g.lineTo(x + ww - r() * 3, y + hh - 5); g.quadraticCurveTo(x + ww, y + hh, x + ww - 6, y + hh); g.lineTo(x + 5, y + hh - r() * 3); g.quadraticCurveTo(x, y + hh, x, y + hh - 6); g.lineTo(x + r() * 3, y + 5); g.closePath(); g.fill();
    g.strokeStyle = `rgba(35,25,30,${0.55 + 0.25 * r()})`; g.lineWidth = 3 + 2 * r(); g.stroke();
    g.strokeStyle = 'rgba(255,250,235,0.35)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 8, y + 4); g.lineTo(x + ww - 8, y + 5); g.stroke();
    if (r() < 0.25) { g.strokeStyle = 'rgba(40,28,30,0.5)'; g.lineWidth = 1.5; g.beginPath(); let px = x + r() * ww, py = y + 4; g.moveTo(px, py); for (let s = 0; s < 4; s++) { px += (r() - 0.5) * 20; py += hh / 5; g.lineTo(px, py); } g.stroke(); }
  }
  strokes(g, w, h, r, c, 260, 0.12, 40);
}, { repeat });
// packed earth / road: warm base, long brush strokes along the road, pebbles with ink, tufts of grass at the edges
export const paintGround = (c, { seed = 5, repeat, grass = [0.36, 0.5, 0.2] } = {}) => tex(1024, 1024, (g, w, h) => {
  const r = rng(seed); g.fillStyle = rgb(c); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,240,210,${0.06 * r()})` : `rgba(70,45,25,${0.08 * r()})`; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + 90 * r(), 10 + 30 * r(), r() * 3, 0, 7); g.fill(); }
  strokes(g, w, h, r, c, 500, 0.16, 50);
  for (let i = 0; i < 140; i++) { const x = r() * w, y = r() * h, s = 3 + 7 * r(); g.fillStyle = rgb(c, 0.7 + 0.5 * r()); g.strokeStyle = 'rgba(45,30,20,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, y, s, s * 0.7, r() * 3, 0, 7); g.fill(); g.stroke(); }
  for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; g.strokeStyle = rgb(grass, 0.8 + 0.4 * r()); g.lineWidth = 2; for (let b = 0; b < 5; b++) { g.beginPath(); g.moveTo(x + b * 3, y); g.lineTo(x + b * 3 + (r() - 0.5) * 10, y - 8 - 10 * r()); g.stroke(); } }
}, { repeat });
// cobbles for the night street
export const paintCobble = (c, { seed = 7, repeat } = {}) => tex(1024, 1024, (g, w, h) => {
  const r = rng(seed); g.fillStyle = rgb(c, 0.5); g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 52) for (let x = (y / 52 % 2) * 30 - 30; x < w; x += 62) { const k = 0.8 + 0.35 * r(); g.fillStyle = rgb(c, k); g.strokeStyle = 'rgba(20,18,35,0.6)'; g.lineWidth = 3; g.beginPath(); g.ellipse(x + 30 + (r() - 0.5) * 6, y + 26, 27, 21, (r() - 0.5) * 0.3, 0, 7); g.fill(); g.stroke(); g.fillStyle = 'rgba(220,230,255,0.18)'; g.beginPath(); g.ellipse(x + 24, y + 18, 12, 6, -0.3, 0, 7); g.fill(); }
  strokes(g, w, h, r, c, 160, 0.1, 30);
}, { repeat });
// hand the place to the kit look: drop noToon / noInk that createKit puts on every set material and mesh (kit/sets/kit.js:92,99)
// so engine/look.js toonifies it with SET_LOOK and inks it; glow, sky and transparent materials stay as they are
export function toKitLook(root) {
  root.userData.noInk = false;
  root.traverse(o => { if (o.isGroup) o.userData.noInk = false; if (!o.isMesh) return; const ms = Array.isArray(o.material) ? o.material : [o.material];
    if (ms.every(m => m && m.isMeshStandardMaterial && !m.transparent && !m.userData.light)) { o.userData.noInk = false; for (const m of ms) delete m.userData.noToon; } });
}

// ---- SMOKE: a soft dust column of camera-facing puffs (radial gradient, no ink) that billows and climbs, and rubble round its foot
const puffTex = () => tex(256, 256, (g, w, h) => { const r = rng(21); for (let i = 0; i < 9; i++) { const x = w / 2 + (r() - 0.5) * w * 0.35, y = h / 2 + (r() - 0.5) * h * 0.35, R = w * (0.22 + 0.12 * r()); const gr = g.createRadialGradient(x, y, 0, x, y, R); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); } });
const PLANE = new THREE.PlaneGeometry(1, 1);
export function smokeColumn(K, at, { f0 = 1415, height = 70, n = 70, col = [0.86, 0.62, 0.46], dark = [0.55, 0.38, 0.3] } = {}) {
  const grp = K.group([0, 0, 0]), map = puffTex(), r = rng(17), B = K.B, puffs = [];
  for (let i = 0; i < n; i++) {
    const t = i / n, c = new THREE.Color().setRGB(...col.map((v, k) => v + (dark[k] - v) * (0.25 + 0.6 * r() * (1 - t))), THREE.SRGBColorSpace);
    const m = new THREE.MeshBasicMaterial({ map, color: c, transparent: true, depthWrite: false, opacity: 0.95 }); m.userData.noToon = true;
    const s = new THREE.Mesh(PLANE, m); Object.assign(s.userData, { noInk: true, noPrepass: true }); s.onBeforeRender = (_r, _s, cam) => s.quaternion.copy(cam.quaternion); grp.add(s);
    puffs.push({ s, t, a: r() * 6.28, rr: (0.4 + r()) * (1.5 + 5 * t), z: t * height, w: 5 + 11 * t + 4 * r(), sp: 0.5 + r() });
  }
  K.anim('smokeCol', grp, f => { const k = Math.max(0, f - f0) / 30; for (const p of puffs) { const z = Math.min(p.z + k * 4 * p.sp, height * 1.15); const a = p.a + k * 0.25 * p.sp, x = at[0] + Math.cos(a) * p.rr, y = at[1] + Math.sin(a) * p.rr * 0.4;
    p.s.position.copy(B(x, y, at[2] + z)); const w = p.w * (0.85 + 0.15 * Math.sin(k + p.a)); p.s.scale.set(w, w, 1); } });
  return grp;
}
export function rubble(K, at, mat) { const r = rng(31); for (let i = 0; i < 90; i++) { const x = at[0] + (r() - 0.5) * 34, y = at[1] + (r() - 0.5) * 12, s = 0.6 + r() * 2.2; K.cube([x, y, s * 0.3], [s, s * (0.6 + r()), s * 0.7], mat, { rotZ: r() * 90 }); }
  for (let i = 0; i < 6; i++) { const x = at[0] - 14 + r() * 28, y = at[1] - 2 + r() * 6, h = 4 + r() * 12; K.box([x, y, 0], [x + 1 + r() * 2, y + 1 + r() * 2, h], mat); } }

// ---- CAP: rick's caption words at the shots the blind test checks (rick's own burned-in captions, read off its frames)
export const CAP_LINE = 'cap';
