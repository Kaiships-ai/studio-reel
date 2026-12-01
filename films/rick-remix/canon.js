// rick-remix on the canon (p1q lane L3, 02/12): Set3's hand-painted way (set3c) carried to all 23 shots, opt-in by ?try=CANON:1
// (or the films/rick-remix/canon wrapper). STANDARD.md stations 2 (one world: one palette, painted surfaces), 6 (layout:
// FG/MG/BG, 40 mm close-ups set here in the film, never in the engine) and 8 (look: surfacing, light, air).
// Off (no CANON flag) nothing here runs and the film renders byte for byte as before.
//
// Lane L2's kit assets (l2.js, ?try=L2:1): the sculpted dragon head (SH020, and on every jar head), the gothic throne and
// goblet, the hand lantern and the atmosphere layer. films/rick-remix/canon-l2 opens the film with both flags on.
import * as THREE from 'three';
import { tex, rng } from '/styles/stick-man/kit/sets/kit.js';
import { paintStone, paintGround } from '/films/rick-remix/fixes.js';
import { L2 } from '/films/rick-remix/l2.js';
import { alloutA2 } from '/films/rick-remix/allout-a2.js';   // p1q all-out lane A2 (?try=ALLOUT:1); off: nothing runs
import { builtGroup } from '/styles/stick-man/kit/props/built.js';
import { ALLOUT, a1Dress } from '/films/rick-remix/a1.js';   // ?try=ALLOUT:1 lane A1's outdoor worlds (a1.js); off: nothing changes

const QS = new URLSearchParams(globalThis.location?.search || '');
const TRY = Object.fromEntries((QS.get('try') || '').split(',').filter(Boolean).map(x => x.split(':')));
export const CANON = TRY.CANON != null ? TRY.CANON !== '0' : !!globalThis.RR_CANON;

// ---------------------------------------------------------------- the close-up lens (registry close-up-lens: Kai asks 40 mm)
export const CU_LENS = 40, CU_KINDS = ['cu', 'mcu', 'insert'];
// the same framing on another lens: the camera slides along its aim line (acts.js relens)
export const relens = (c, L) => c && { ...c, pos: c.aim.map((a, i) => +(a + (c.pos[i] - a) * L / c.lens).toFixed(3)), lens: L };

// ---------------------------------------------------------------- painters: ink line, flat tone, one soft shade, dabs of light
const INK = 'rgba(48,24,26,0.8)';
const css = (c, k = 1, a = 1) => `rgba(${Math.round(255 * Math.min(1, c[0] * k))},${Math.round(255 * Math.min(1, c[1] * k))},${Math.round(255 * Math.min(1, c[2] * k))},${a})`;
function brush(g, w, h, r, n, a, len) {
  for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, l = len * (0.5 + r()), ang = (r() - 0.5) * 0.7, light = r() > 0.5;
    g.strokeStyle = light ? `rgba(255,246,225,${a * r()})` : `rgba(45,25,20,${a * r()})`; g.lineWidth = 2 + r() * 6; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 8, x + l * Math.cos(ang), y + l * Math.sin(ang)); g.stroke(); }
}
// a flat painted tone: the base colour lit at the top, one soft shade at the bottom, brush marks, an ink rim round the face
const tone = (c, seed = 1, { rim = true } = {}) => tex(512, 512, (g, w, h) => {
  const r = rng(seed), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, css(c, 1.12)); gr.addColorStop(0.55, css(c, 1.0)); gr.addColorStop(1, css(c, 0.8));
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,240,215,${0.07 * r()})` : `rgba(50,30,25,${0.08 * r()})`; g.beginPath(); g.ellipse(r() * w, r() * h, 40 + 90 * r(), 18 + 40 * r(), r() * 3, 0, 7); g.fill(); }
  brush(g, w, h, r, 120, 0.12, 36);
  if (rim) { g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(0, 0, w, h); }
});
// gold leaf: warm gradient, engraved scrolls, pale dabs
const gold = (c, seed = 3) => tex(512, 512, (g, w, h) => {
  const r = rng(seed), gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, css(c, 1.25)); gr.addColorStop(0.45, css(c, 0.95)); gr.addColorStop(1, css(c, 0.65)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(100,56,14,0.5)'; g.lineWidth = 3; for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h, s = 14 + 20 * r(); g.beginPath(); g.arc(x, y, s, 0, 4.4); g.stroke(); }
  g.fillStyle = 'rgba(255,246,190,0.6)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.ellipse(r() * w, r() * h, 3 + 8 * r(), 2 + 3 * r(), r() * 3, 0, 7); g.fill(); }
  g.strokeStyle = INK; g.lineWidth = 7; g.strokeRect(0, 0, w, h);
});
// the jar's cast bronze: blue-grey, darker at the foot, engraved bands of cloud scrolls, worn light on the shoulder
const bronze = () => tex(1024, 512, (g, w, h) => {
  const r = rng(77), gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#454b58'); gr.addColorStop(0.35, '#646c7a'); gr.addColorStop(0.7, '#555c6a'); gr.addColorStop(1, '#363b46'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  for (const y of [0.2, 0.5, 0.8]) { g.strokeStyle = 'rgba(40,38,52,0.7)'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, y * h); g.lineTo(w, y * h); g.stroke();
    for (let x = 20; x < w; x += 64) { g.strokeStyle = 'rgba(40,38,52,0.55)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y * h + 22, 14, Math.PI, 2.4 * Math.PI); g.stroke(); g.beginPath(); g.arc(x + 28, y * h + 22, 9, 0, Math.PI * 1.3); g.stroke(); } }
  brush(g, w, h, r, 160, 0.14, 40);
});
// a painted mountain range on a clear card: rock faces in two tones, snow caps, an ink outline
export const range = (c, { seed = 9, snow = true, peaks = 4 } = {}) => tex(2048, 1024, (g, w, h) => {
  const r = rng(seed); g.clearRect(0, 0, w, h);
  for (let k = 0; k < peaks; k++) { const cx = w * (k + 0.5) / peaks + (r() - 0.5) * w * 0.12, top = h * (0.08 + 0.3 * r()), hw = w * (0.22 + 0.12 * r());
    const pts = [[cx - hw, h]]; for (let i = 1; i < 8; i++) { const t = i / 8; pts.push([cx - hw + hw * t, h - (h - top) * Math.pow(t, 0.9) + (r() - 0.5) * 30]); } pts.push([cx, top]);
    for (let i = 1; i < 8; i++) { const t = 1 - i / 8; pts.push([cx + hw - hw * t, h - (h - top) * Math.pow(t, 0.9) + (r() - 0.5) * 30]); } pts.push([cx + hw, h]);
    g.fillStyle = css(c, 0.95); g.strokeStyle = 'rgba(50,40,60,0.85)'; g.lineWidth = 5; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts) g.lineTo(...p); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = css(c, 0.72); g.beginPath(); g.moveTo(cx, top); for (let i = 9; i < pts.length; i++) g.lineTo(...pts[i]); g.lineTo(cx + hw * 0.1, h); g.closePath(); g.fill();   // the shade side
    for (let i = 0; i < 24; i++) { const y = top + (h - top) * (0.2 + 0.7 * r()), x = cx + (r() - 0.5) * hw * 1.4 * (y - top) / (h - top); g.strokeStyle = 'rgba(60,45,70,0.45)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - 0.3) * 40, y + 30 + 40 * r()); g.stroke(); }
    if (snow) { g.fillStyle = '#f4f2fa'; g.strokeStyle = 'rgba(50,40,60,0.8)'; g.lineWidth = 4; g.beginPath(); const sd = (h - top) * 0.22; g.moveTo(cx, top);
      g.lineTo(cx + hw * 0.16, top + sd); g.lineTo(cx + hw * 0.07, top + sd * 0.8); g.lineTo(cx - hw * 0.02, top + sd * 1.1); g.lineTo(cx - hw * 0.09, top + sd * 0.85); g.lineTo(cx - hw * 0.16, top + sd); g.closePath(); g.fill(); g.stroke(); } }
});
// a painted town (day or night): gabled houses, steep roofs, windows, ink line, on a clear card
export const town = ({ wall = [0.93, 0.86, 0.76], roof = [0.72, 0.36, 0.3], win = '#5a4a50', seed = 43, n = 34 } = {}) => tex(2048, 512, (g, w, h) => {
  const r = rng(seed); g.clearRect(0, 0, w, h);
  for (let i = 0; i < n; i++) { const x = r() * w, bw = 60 + 80 * r(), bh = 80 + 150 * r(), y = h - bh, k = 0.85 + 0.25 * r();
    g.fillStyle = css(wall, k); g.strokeStyle = 'rgba(50,30,30,0.85)'; g.lineWidth = 4; g.fillRect(x, y, bw, bh); g.strokeRect(x, y, bw, bh);
    g.fillStyle = css(roof, 0.85 + 0.3 * r()); g.beginPath(); g.moveTo(x - 8, y); g.lineTo(x + bw / 2, y - 50 - 70 * r()); g.lineTo(x + bw + 8, y); g.closePath(); g.fill(); g.stroke();
    for (let k2 = 0; k2 < 3; k2++) if (r() < 0.6) { g.fillStyle = win; g.fillRect(x + 12 + k2 * (bw - 34) / 2, y + 20 + 40 * r(), 12, 18); } }
});

// a painted castle on its hill: a curtain wall, round towers with cone roofs, a tall keep, windows and banners, clear around
export const castle = ({ wall = [0.95, 0.86, 0.84], roof = [0.42, 0.48, 0.78], win = '#6a4a58', hill = [0.5, 0.62, 0.3], seed = 31 } = {}) => tex(1024, 1024, (g, w, h) => {
  const r = rng(seed); g.clearRect(0, 0, w, h); const ink = 'rgba(60,34,40,0.9)';
  g.fillStyle = css(hill); g.strokeStyle = ink; g.lineWidth = 5; g.beginPath(); g.moveTo(0, h); g.quadraticCurveTo(w * 0.2, h * 0.72, w * 0.5, h * 0.7); g.quadraticCurveTo(w * 0.8, h * 0.72, w, h); g.closePath(); g.fill(); g.stroke();
  const tower = (x, y, tw, th, rk = 1.6) => { g.fillStyle = css(wall, 0.85 + 0.2 * r()); g.strokeStyle = ink; g.lineWidth = 4; g.fillRect(x - tw / 2, y - th, tw, th); g.strokeRect(x - tw / 2, y - th, tw, th);
    g.fillStyle = css(wall, 0.7); g.fillRect(x + tw * 0.15, y - th, tw * 0.35, th);
    g.fillStyle = css(roof, 0.9 + 0.2 * r()); g.beginPath(); g.moveTo(x - tw * 0.62, y - th); g.lineTo(x, y - th - tw * rk); g.lineTo(x + tw * 0.62, y - th); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = ink; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y - th - tw * rk); g.lineTo(x, y - th - tw * rk - 26); g.stroke(); g.fillStyle = '#c8403a'; g.fillRect(x, y - th - tw * rk - 26, 18, 10);
    for (let k = 0; k < 3; k++) if (r() < 0.8) { g.fillStyle = win; g.fillRect(x - 5, y - th + 24 + k * th / 3.4, 10, 18); } };
  const base = h * 0.74; g.fillStyle = css(wall, 0.9); g.strokeStyle = ink; g.lineWidth = 4; g.fillRect(w * 0.18, base - 110, w * 0.64, 110); g.strokeRect(w * 0.18, base - 110, w * 0.64, 110);
  for (let x = w * 0.18; x < w * 0.82; x += 26) { g.fillStyle = css(wall, 0.9); g.fillRect(x, base - 128, 15, 18); g.strokeRect(x, base - 128, 15, 18); }
  tower(w * 0.5, base - 60, 120, 380, 1.4); tower(w * 0.36, base - 40, 80, 250); tower(w * 0.64, base - 40, 80, 270); tower(w * 0.2, base, 70, 200); tower(w * 0.8, base, 70, 210); tower(w * 0.43, base - 90, 54, 330, 2.0); tower(w * 0.58, base - 90, 50, 300, 2.0);
  g.fillStyle = '#5a3a30'; g.beginPath(); g.moveTo(w * 0.47, base); g.lineTo(w * 0.47, base - 50); g.arc(w * 0.5, base - 50, w * 0.03, Math.PI, 0); g.lineTo(w * 0.53, base); g.closePath(); g.fill(); g.stroke();
});

// ---------------------------------------------------------------- the paint pass: every set surface in the painted way
const srgb = c => { const o = {}; c.getRGB(o, THREE.SRGBColorSpace); return [o.r, o.g, o.b]; };
function mapAvg(map) {
  const cv = map?.image; if (!cv?.getContext) return null; const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let s = [0, 0, 0], n = 0;
  for (let i = 0; i < d.length; i += 4 * 97) { s[0] += d[i]; s[1] += d[i + 1]; s[2] += d[i + 2]; n++; } return s.map(v => v / n / 255);
}
const INDOOR = ['hall', 'banquet', 'jarin'];
// the bible's palette per place: indoors warm grey stone, never near white (WORLD.md: rick's hall is warm grey and wine red)
const GRADE = { hall: [0.8, 0.72, 0.66], banquet: [0.85, 0.78, 0.7] };
// paint the place's own surfaces (called before Set3 adds its painted pieces, so those are never painted twice)
export function paintPlace(K, place) {
  const done = new Map(), box = new THREE.Box3(), sz = new THREE.Vector3(); let seed = 100;
  K.root.updateMatrixWorld(true);
  K.root.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material)) return; const m = o.material;
    if (!m?.isMeshStandardMaterial || m.transparent || m.userData.pbr || m.userData.light || m.userData.canon) return;
    if (done.has(m)) { o.material = done.get(m); return; }
    const c0 = srgb(m.color), avg = m.map ? mapAvg(m.map) : null; if (m.map && !avg) return;   // a loaded photo map: leave it
    const g0 = GRADE[place] || [1, 1, 1], c = (avg ? c0.map((v, i) => v * avg[i]) : c0).map((v, i) => v * g0[i]);
    box.setFromObject(o).getSize(sz); const flat = sz.y < 0.35 && Math.max(sz.x, sz.z) > 2.5;   // three y is up
    const jar = o.geometry?.type === 'LatheGeometry' && o.parent === K.props.jar;
    let map, repeat = m.map ? [m.map.repeat.x, m.map.repeat.y] : [1, 1], metal = Math.min(m.metalness, 0.3);
    if (jar || (place === 'jarin' && m.side === THREE.BackSide)) { map = bronze(); repeat = jar ? [2, 1] : [4, 2]; }
    else if (m.metalness >= 0.6 && c[0] > c[2] * 1.4) map = gold(c, seed++);
    else if (m.map && flat) map = INDOOR.includes(place) ? paintStone(c, { rows: 6, cols: 6, seed: seed++ }) : paintGround(c, { seed: seed++, grass: c.map((v, i) => v * [0.7, 0.95, 0.6][i]) });
    else if (m.map) map = paintStone(c, { seed: seed++ });
    else map = tone(c, seed++, { rim: !flat });
    if (repeat) { map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(...repeat); }
    const n = m.clone(); n.color.setRGB(1, 1, 1); n.map = map; n.metalness = metal; n.userData = { ...m.userData, canon: true };
    done.set(m, n); o.material = n;
  });
  return done.size;
}

// ---------------------------------------------------------------- per place: depth layers, painted backdrops, light, air
export async function canonDress(K, o, place) {
  const D = DRESS[o.night ? `${place}Night` : place]; if (D) await D(K, o);
  await hooks(K, o, place);
}

// the hall runner: a blue field, a red border with a gold line, a diamond chain down the middle
const runner = () => tex(256, 512, (g, w, h) => { g.fillStyle = '#7a1a1e'; g.fillRect(0, 0, w, h); g.fillStyle = '#22386e'; g.fillRect(34, 0, w - 68, h);
  g.strokeStyle = '#d6a64a'; g.lineWidth = 4; for (const x of [28, w - 28]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 32; y < h; y += 64) { g.strokeStyle = 'rgba(130,160,225,0.55)'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, y - 26); g.lineTo(w / 2 + 40, y); g.lineTo(w / 2, y + 26); g.lineTo(w / 2 - 40, y); g.closePath(); g.stroke(); }
  g.strokeStyle = INK; g.lineWidth = 3; g.strokeRect(0, -4, w, h + 8); });
// leaves: overlapping inked leaf clumps in two greens
const leaves = (c = [0.3, 0.5, 0.22], seed = 41) => tex(512, 512, (g, w, h) => {
  const r = rng(seed); g.fillStyle = css(c, 0.6); g.fillRect(0, 0, w, h);
  for (let i = 0; i < 240; i++) { const x = r() * w, y = r() * h, s = 14 + 20 * r(); g.fillStyle = css(c, r() > 0.5 ? 1.15 : 0.85); g.strokeStyle = 'rgba(20,35,15,0.8)'; g.lineWidth = 2.5;
    g.beginPath(); g.arc(x, y, s, Math.PI * 1.05, Math.PI * 1.95); g.quadraticCurveTo(x + s, y + s * 0.4, x, y + s * 0.3); g.quadraticCurveTo(x - s, y + s * 0.4, x - s, y); g.fill(); g.stroke(); }
});
// a grass tuft card: blades and a few flowers, clear around
const tuftTex = (c = [0.36, 0.58, 0.24], seed = 51, flowers = true) => tex(256, 256, (g, w, h) => {
  g.clearRect(0, 0, w, h); const r = rng(seed);
  for (let i = 0; i < 46; i++) { const x = 20 + r() * 216; g.strokeStyle = css(c, 0.7 + 0.6 * r()); g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, h); g.quadraticCurveTo(x + (r() - 0.5) * 30, h * 0.6, x + (r() - 0.5) * 60, h * (0.1 + 0.45 * r())); g.stroke(); }
  if (flowers) for (let i = 0; i < 6; i++) { const x = 30 + r() * 196, y = h * (0.3 + 0.4 * r()); g.fillStyle = ['#f4e27a', '#f2f0ea', '#e87a6a'][i % 3]; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill(); g.stroke(); }
});
const rangeNoFog = (...a) => { const t = range(...a); t.userData.noFog = true; return t; };   // a range card keeps its painted value: the act haze greyed it (review r1: SH070, SH170)
const clearMat = (map, o = {}) => { const m = new THREE.MeshStandardMaterial({ map, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 1, ...o }); m.userData.noToon = true; m.userData.canon = true; return m; };
const basicCard = (map, o = {}) => { const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: !map.userData?.noFog, ...o }); m.userData.noToon = true; m.userData.canon = true; return m; };
// a card at `at` (Blender metres, its foot at z) w x h, turned to face the point `look`
function cardAt(K, at, w, h, m, look, { ink = false } = {}) {
  const x = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); x.position.copy(K.B(at[0], at[1], at[2] + h / 2)); x.lookAt(K.B(look[0], look[1], at[2] + h / 2));
  Object.assign(x.userData, { noInk: !ink, noPrepass: true }); K.root.add(x); return x;
}
// hide the set's own cone mountains (a cylinder with a pointed top and a radius of 15 m or more)
function hideCones(K) { K.root.traverse(o => { const p = o.geometry?.parameters; if (o.isMesh && o.geometry.type === 'CylinderGeometry' && p.radiusBottom >= 15 && p.radiusTop <= 1.01) o.visible = false; }); }
// a tree: a trunk and three inked leaf clumps
function tree(K, at, s = 1, M) {
  K.cyl([at[0], at[1], 1.2 * s], 0.16 * s, 2.4 * s, M.bark, { seg: 10 });
  for (const [dx, dy, dz, r] of [[0, 0, 2.9, 1.2], [-0.7, 0.2, 2.4, 0.85], [0.7, -0.1, 2.5, 0.9]]) K.sphere([at[0] + dx * s, at[1] + dy * s, at[2] + dz * s], r * s, M.leaves, { sz: 0.85, seg: 18 });
}
// a row of tuft cards along a line (the foreground layer), each turned to the camera point
function tufts(K, M, x0, x1, y, look, { step = 0.45, h = 0.42, seed = 3 } = {}) { const r = rng(seed); for (let x = x0; x < x1; x += step * (0.6 + 0.8 * r())) cardAt(K, [x, y + (r() - 0.5) * 0.6, 0], h * 1.4 * (0.7 + 0.6 * r()), h * (0.7 + 0.6 * r()), M.tuft, look); }
const kitMats = (K, day = true) => ({ bark: K.mat([1, 1, 1], 0.8, { map: tone([0.42, 0.28, 0.18], 61) }), leaves: K.mat([1, 1, 1], 0.9, { map: leaves(day ? [0.32, 0.52, 0.22] : [0.14, 0.26, 0.24]) }),
  tuft: clearMat(tuftTex(day ? [0.38, 0.6, 0.24] : [0.2, 0.38, 0.4], 51, day)) });
// the farm's block castle (set.js farm, x -8..8, y 45..53) swapped for a painted one on its hill
function hideFarmCastle(K, o, day = true) {
  if (o.ruined) return; const b = new THREE.Box3(), c = new THREE.Vector3();
  K.root.traverse(x => { if (!x.isMesh) return; b.setFromObject(x).getCenter(c); if (Math.abs(c.x) <= 8.5 && -c.z >= 44 && -c.z <= 54) x.visible = false; });
  const cc = cardAt(K, [0, 49, -1], 30, 30, basicCard(castle(day ? { wall: [0.97, 0.84, 0.82], roof: [0.5, 0.5, 0.8], hill: [0.6, 0.62, 0.34] } : { wall: [0.5, 0.5, 0.72], roof: [0.3, 0.3, 0.52], win: '#ffb45a', hill: [0.18, 0.28, 0.3] })), [0.4, -7.5, 2.2]);
  const dir = new THREE.Vector3(); cc.onBeforeRender = (r, sc, cam) => { cc.material.opacity = cam.getWorldDirection(dir).y > 0.25 ? 0 : 1; };   // SH230 looks steeply up at the peak: no castle in its corner
}
const mark = K => K.root.traverse(o => { if (o.isMesh && o.material && !Array.isArray(o.material)) o.material.userData.canon = true; });

// L2: every jar head is the kit's sculpted dragon head (one build, cloned), the ball still in its mouth
function jarDragons(K) {
  const jar = K.props.jar; if (!jar?.userData.heads) return; let proto = null;
  for (const { h, ball } of jar.userData.heads) { if (!h.visible) continue;
    for (const ch of h.children) if (ch !== ball) ch.visible = false;
    proto ||= builtGroup('castle/dragon-head'); const d = proto.clone(); d.children[0].position.set(0, 0, 0); d.rotation.y = Math.PI / 2;
    const S = (h.children[0].geometry.parameters.radius || 0.16) / 0.16, s = 0.62 * S; d.scale.setScalar(s);
    d.position.set(0.52 * S - 0.41 * s, -0.06 * S + 0.13 * s, 0); h.add(d); }   // its mouth on the ball (l2.js: the ball sits at 0.41, -0.13 of the head)
}
async function hooks(K, o, place) { if (L2) jarDragons(K); if (ALLOUT) await a1Dress(K, o, place); await alloutA2(K, o, place); if (ALLOUT) jarShade(K); }
// INT readability (ALLOUT): A2's pale grey jar a step darker (rick's jar: median grey 140, its shade near 60; ours read 150 and
// 121), so the hero's light robe stands off it; once per material
function jarShade(K) {
  const j = K.props.jar; if (!j) return;
  j.traverse(x => { if (!x.isMesh) return; let a2 = false; for (let p = x; p && p !== j; p = p.parent) if (p.userData.a2) a2 = true; if (!a2) return;
    for (const m of [x.material].flat()) if (m?.color && !m.userData.intShade) { m.color.multiplyScalar(0.74); m.userData.intShade = true; } });
}
const DRESS = {
  // the hall: Set3's floor in warm stone (not near white), the blue runner with its red border from the door to the throne step
  hall(K, o) {
    const ty = (o.throneY ?? 9.5) + 0.9, seen = new Map();
    // Set3's pale grey stone (its walls, columns and floor) into the hall's warm grey; its reds and golds stay as approved
    K.root.traverse(x => { const m = x.material; if (!x.isMesh || Array.isArray(m) || !m?.map || m.userData.canon || m.userData.pbr) return;
      if (!seen.has(m)) { const a = mapAvg(m.map); seen.set(m, a && Math.max(...a) - Math.min(...a) < 0.08 && a[0] > 0.45 ? Object.assign(m.clone(), { }) : null); const n = seen.get(m); if (n) { n.color.setRGB(...GRADE.hall.map(v => v * 0.85)); n.userData = { ...m.userData, canon: true }; } }
      if (seen.get(m)) x.material = seen.get(m); });
    K.box([-1.25, -13, 0.002], [1.25, ty - 9, 0.02], K.mat([1, 1, 1], 0.9, { map: runner(), repeat: [1, 4] }), { r: 0 });
    mark(K);
  },
  // SH070: the far mountains painted with snow, a painted town between the army and them
  balcony(K) {
    hideCones(K);
    cardAt(K, [0, 330, -40], 520, 200, basicCard(rangeNoFog([0.55, 0.66, 0.9], { seed: 3, peaks: 5 })), [0, -7, 5]);
    cardAt(K, [0, 175, -16], 220, 40, basicCard(town({ wall: [0.95, 0.93, 0.9], roof: [0.36, 0.46, 0.7], seed: 7, n: 60 })), [0, -7, 5]);
  },
  // SH100: the feast on the table (bread, fruit, goblets), a painted cloth, a warm key on the near diner
  banquet(K) {
    const bread = K.mat([1, 1, 1], 0.8, { map: tone([0.78, 0.5, 0.24], 71) }), roast = K.mat([1, 1, 1], 0.7, { map: tone([0.6, 0.3, 0.14], 72) }), gm = K.mat([1, 1, 1], 0.4, { map: gold([0.85, 0.6, 0.2]), metal: 0.3 });
    const r = rng(9), top = 0.87;
    for (let y = -5.4; y <= 5.4; y += 1.2) { const x = (r() - 0.5) * 1.2;
      K.cyl([x, y, top + 0.01], 0.2, 0.02, gm, { seg: 24 });                                          // a gold plate on the cloth
      if (r() < 0.35) K.sphere([x, y, top + 0.02], 0.15, roast, { sz: 0.6, sx: 1.4, seg: 16 });       // a roast resting on it
      else K.sphere([x, y, top + 0.02], 0.1, bread, { sz: 0.5, sx: 1.5, seg: 14 });                  // a loaf, its foot on the plate
      K.lathe([-x * 0.6, y + 0.5, top], [[0, 0], [0.05, 0], [0.015, 0.03], [0.012, 0.1], [0.05, 0.14], [0.055, 0.2], [0, 0.17]], gm); }
    K.spot([-3.2, -6.5, 3.8], [-1.75, -2.2, 1.2], [1.0, 0.85, 0.65], 40, { angle: 22, pen: 0.7, dist: 12 });
    mark(K);
  },
  // SH120: a painted town over the wall, trees either side of the road, tufts at the road's edges
  gate(K) {
    const M = kitMats(K);
    cardAt(K, [0, 30, 0], 90, 26, basicCard(town({ seed: 13, n: 40 })), [0, -10, 1.5]);
    for (const [x, y, s] of [[-9, 6, 1.6], [9.5, 7, 1.7], [-12, 10, 1.4], [13, 3, 1.5]]) tree(K, [x, y, 0], s, M);
    tufts(K, M, -6, -2.3, -4, [0, -10, 1.5], { seed: 4 }); tufts(K, M, 2.3, 6, -4, [0, -10, 1.5], { seed: 5 });
    mark(K);
  },
  // SH130: the pink range painted behind the sun, grass along the slope in front
  hill(K) {
    hideCones(K); const M = kitMats(K);
    cardAt(K, [0, 95, -10], 260, 70, basicCard(rangeNoFog([0.82, 0.5, 0.62], { seed: 5, snow: false, peaks: 5 })), [0, -9, 0.4]);
    mark(K);
  },
  // SH140, SH190, SH220, SH230: the snowy peak and the range painted, trees, a painted castle town, grass at the lens
  farm(K, o) {
    hideCones(K); const M = kitMats(K); hideFarmCastle(K, o);
    cardAt(K, [60, 232, -10], 230, 150, basicCard(rangeNoFog([0.74, 0.66, 0.8], { seed: 11, peaks: 1 })), [1, -10, 1.5]);
    cardAt(K, [-40, 260, -10], 300, 90, basicCard(rangeNoFog([0.7, 0.66, 0.82], { seed: 12, peaks: 4 })), [1, -10, 1.5]);
    cardAt(K, [0, 112, 0], 120, 28, basicCard(town({ seed: 17, n: 44 })), [0.4, -7.5, 2.2]);
    for (const [x, y, s] of [[7.5, 6, 1.6], [-8, 9, 1.8], [12, 14, 1.4], [-14, 16, 1.5], [4.5, 18, 1.2]]) tree(K, [x, y, 0], s, M);
    tufts(K, M, -5, 6, -3.2, [0.4, -7.5, 2.2], { seed: 7 }); tufts(K, M, -6, 6, -1.6, [0.4, -7.5, 2.2], { seed: 8, h: 0.3 });
    mark(K);
  },
  farmNight(K, o) {
    hideCones(K); const M = kitMats(K, false); hideFarmCastle(K, o, false);
    cardAt(K, [-30, 240, -10], 320, 110, basicCard(rangeNoFog([0.3, 0.32, 0.55], { seed: 12, peaks: 4 })), [2.2, -7.5, 1.7]);
    cardAt(K, [0, 112, 0], 120, 28, basicCard(town({ wall: [0.42, 0.44, 0.66], roof: [0.25, 0.27, 0.48], win: '#ffb45a', seed: 17, n: 44 })), [2.2, -7.5, 1.7]);
    for (const [x, y, s] of [[7.5, 6, 1.6], [-8, 9, 1.8], [12, 14, 1.4]]) tree(K, [x, y, 0], s, M);
    tufts(K, M, -2, 6, -3.2, [2.2, -7.5, 1.7], { seed: 9 });
    mark(K);
  },
  // SH160: the night town painted beyond the bars
  bars(K) {
    K.root.traverse(x => { const p = x.geometry?.parameters; if (x.isMesh && x.geometry.type === 'CylinderGeometry' && Math.abs(p.radiusTop - 1.5) < 1e-6 && Math.abs(p.height - 1) < 1e-6) x.visible = false; });   // the brick disc over the cell (review r1): the night range shows instead
    cardAt(K, [-10, 70, -4], 160, 34, basicCard(rangeNoFog([0.28, 0.3, 0.55], { seed: 25, peaks: 4 })), [0, -4, 2.9]);
    cardAt(K, [0, 34, 0], 70, 20, basicCard(town({ wall: [0.42, 0.44, 0.66], roof: [0.25, 0.27, 0.48], win: '#ffb45a', seed: 19, n: 40 })), [0, -4, 2.9]); mark(K); },
  // SH170: night hills painted beyond the wall walk
  wallwalk(K) { hideCones(K); K.point([1.3, -1.3, 2.5], [1.0, 0.8, 0.55], 7, 2.4);   // a wall lamp over the near guard's head (SH170 head contrast, review r1)
    cardAt(K, [-20, 140, -6], 240, 34, basicCard(rangeNoFog([0.13, 0.15, 0.3], { seed: 21, snow: false, peaks: 5 })), [1.6, -2.5, 3.2]); mark(K); },
  // SH200: the range behind the falling palace, trees in front of the city
  ruins(K) {
    const M = kitMats(K);
    cardAt(K, [0, 190, -10], 360, 110, basicCard(rangeNoFog([0.78, 0.68, 0.78], { seed: 23, peaks: 5 })), [0, -12, 5]);
    for (let i = 0; i < 14; i++) tree(K, [-40 + i * 6 + (i % 3), 30 + (i % 4) * 3, 0], 1.5, M);
    mark(K);
  },
};
