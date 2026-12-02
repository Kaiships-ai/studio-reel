// Street: an autumn suburb, one road along x, houses set back both sides (fronts at y = +-11), trees on the verges.
// Promoted from an earlier what-if film for tools/run/oneline.mjs. Blender metres, z up; yaw 0 faces -y (the camera side).
// The camera side (-y) is clear by default: no trees, lamps or garden dressing between a camera on that pavement and the
// road (clear: false puts them back). setOpts: state 'day' | 'night'; blackoutF: at that frame every window and street lamp goes out (night; 'dark: true' =
// out from the start); lightF + win [x, y, z]: one window (WINDOW size) lights warm at that frame, its wall lit round it;
// props [[kind ('chair' | 'bench'), x, y, yaw, opts?], ...]: those kit pieces (dress.js) stand there (red unless opts are given). The far window and the props are the promised pictures the
// words-have-pictures gate (tools/gates/pictures.mjs) measures.
import * as THREE from 'three';
import { createKit, rng, B, tex } from '/styles/stick-man/kit/sets/kit.js';
import { pieceGroup } from '/styles/stick-man/kit/sets/dress.js';
import { toon } from '/styles/stick-man/engine/look.js';
import { solid } from '/styles/stick-man/engine/cast.js';
export const WINDOW = [1.5, 1.5];   // the lighting window's pane, width x height (m)
export const SUN_DIR = [-0.55, -0.35, 0.42], SUN_CENTER = [8, 0, 0.5], SUN_HALF = 26, PLACES = {}, MARKS = {}, CAMERA_SIDE = [0, -1], CAMERA_ROOM = [[[-60, -30], [90, 30]]], COLLIDE = [];
export const LANE = -1.3, ROAD = 3.6, WALK = 5.6;
export const HOUSE_X = Array.from({ length: 13 }, (_, k) => -66 + 13.5 * k), HOME = [1.5, 11];   // the family's house: x = 1.5 on the +y side; its front at y = 11, porch edge at y = 9.0 (deck top z 0.36), step at y 8.75 (z 0.18)
export const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lin = c => c.map(x => (x <= 0.04045 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)));
export const pl = (m, x, y, z) => { m.position.set(x, y, z); return m; };
export const inked = (geo, rgb, t = 0.014, o = {}) => { const m = solid(geo, toon(lin(rgb), { shade: o.shade || [0.82, 0.74, 0.80], sheen: 0, rough: 1, rim: 0.05, char: 1, ...o }), t); m.receiveShadow = true; m.castShadow = true; return m; };
export function farStage(stage, far = 400, near = 0.06) { stage.camera.far = far; stage.camera.near = near; stage.camera.updateProjectionMatrix(); for (const p of ['ink', 'dof', 'air']) { const u = stage.passes[p]?.uniforms; if (u?.cFar) u.cFar.value = far; if (u?.cNear) u.cNear.value = near; } }

// windows: day = sky in the glass; night = warm, some dark
function winTex(night, seed) { const r = rng(seed); return tex(256, 256, (g, w) => { g.fillStyle = night ? '#1a1420' : '#3b4a5e'; g.fillRect(0, 0, w, w);
  if (night) { const q = g.createRadialGradient(128, 150, 10, 128, 150, 150); q.addColorStop(0, '#ffcf8a'); q.addColorStop(1, '#d9873e'); g.fillStyle = r() < 0.8 ? q : '#20192a'; g.fillRect(10, 10, w - 20, w - 20); }
  else { const q = g.createLinearGradient(0, 0, w, w); q.addColorStop(0, '#9fc3e6'); q.addColorStop(0.5, '#5f7f9f'); q.addColorStop(1, '#41566f'); g.fillStyle = q; g.fillRect(10, 10, w - 20, w - 20); }
  g.fillStyle = '#f4efe6'; g.fillRect(122, 0, 12, w); g.fillRect(0, 122, w, 12); g.lineWidth = 20; g.strokeStyle = '#f4efe6'; g.strokeRect(0, 0, w, w); }); }

export function street(stage, o = {}) {
  const state = o.state || 'day', night = state === 'night', r = rng(o.seed ?? 12);
  const K = createKit(stage, { env: night ? { top: [0.06, 0.07, 0.14], mid: [0.12, 0.10, 0.16], bottom: [0.08, 0.06, 0.07] } : { top: [0.55, 0.66, 0.86], mid: [0.86, 0.74, 0.62], bottom: [0.42, 0.34, 0.26] }, envK: night ? 0.5 : 0.9 });
  stage.scene.background = null; farStage(stage);
  const out = { K, state, windows: [] };
  // ground: road, kerbs, pavements, verges, lawns
  const asphalt = K.mat(night ? [0.52, 0.52, 0.58] : [1.0, 0.98, 1.0], 0.9, { env: 0.05, map: tex(512, 512, (g, w) => { g.fillStyle = '#c4c2c8'; g.fillRect(0, 0, w, w); const q = rng(4); for (let i = 0; i < 3000; i++) { const v = 70 + 60 * q() | 0; g.fillStyle = `rgba(${v},${v},${v + 6},0.25)`; g.fillRect(q() * w, q() * w, 2, 2); } }), repeat: [30, 2] });
  K.box([-80, -ROAD, -0.05], [120, ROAD, 0], asphalt, { r: 0, cast: false });
  for (let x = -78; x < 118; x += 6) K.box([x, -0.06, 0.001], [x + 3, 0.06, 0.004], K.mat([0.92, 0.86, 0.55], 0.8), { r: 0, cast: false });
  for (const s of [-1, 1]) { K.box([-80, s > 0 ? ROAD : -ROAD - 0.18, 0], [120, s > 0 ? ROAD + 0.18 : -ROAD, 0.13], K.mat([0.70, 0.68, 0.66], 0.8), { r: 0.01, cast: false });
    K.box([-80, s > 0 ? ROAD + 0.18 : -WALK - 0.2, 0], [120, s > 0 ? WALK + 0.2 : -ROAD - 0.18, 0.12], K.mat(night ? [0.40, 0.38, 0.42] : [0.78, 0.74, 0.70], 0.85, { map: tex(256, 256, (g, w) => { g.fillStyle = '#d8d2ca'; g.fillRect(0, 0, w, w); g.strokeStyle = '#b8b0a6'; g.lineWidth = 4; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * w / 4, 0); g.lineTo(i * w / 4, w); g.stroke(); } }), repeat: [100, 1] }), { r: 0, cast: false }); }
  const grass = K.mat(night ? [0.10, 0.16, 0.12] : [0.42, 0.56, 0.30], 1, { env: 0.2, map: tex(512, 512, (g, w) => { g.fillStyle = '#6f8f4a'; g.fillRect(0, 0, w, w); const q = rng(8); for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${60 + 70 * q() | 0},${100 + 70 * q() | 0},${40 + 30 * q() | 0},0.35)`; g.fillRect(q() * w, q() * w, 2, 5); } }), repeat: [40, 8] });
  for (const s of [-1, 1]) K.box([-80, s > 0 ? WALK + 0.2 : -40, -0.02], [120, s > 0 ? 40 : -WALK - 0.2, 0.06], grass, { r: 0, cast: false });
  // houses: a row each side, gable roofs, porch and steps toward the road, lit windows at night
  const SID = [[0.76, 0.68, 0.56], [0.58, 0.68, 0.76], [0.76, 0.56, 0.48], [0.66, 0.70, 0.56], [0.66, 0.62, 0.60], [0.58, 0.54, 0.66]], ROOF = [[0.34, 0.24, 0.24], [0.26, 0.28, 0.34], [0.40, 0.30, 0.22]];
  const W0 = winTex(night, 1), W1 = winTex(night, 2), wm = [W0, W1].map(t => { const m = new THREE.MeshBasicMaterial({ map: t }); m.userData.noToon = true; if (night) m.color.setScalar(0.85); return m; });
  out.windows = wm;
  const houses = [];
  const house = (cx, s, i) => { const w = 8 + 2 * r(), d = 7.5, h = 5.2 + 1.2 * r(), g = K.group([cx, s * (11 + d / 2), 0]); const c = SID[i % SID.length];
    g.add(pl(inked(new THREE.BoxGeometry(w, h, d), c, 0.02), 0, h / 2, 0));
    const rs = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.4, 0), new THREE.Vector2(w / 2 + 0.4, 0), new THREE.Vector2(0, 2.6)].map(v => v)); const rg = new THREE.ExtrudeGeometry(rs, { depth: d + 0.8, bevelEnabled: false }); rg.translate(0, 0, -(d + 0.8) / 2);
    const roof = inked(rg, ROOF[i % 3], 0.02); roof.position.y = h; roof.rotation.y = 0; g.add(roof);
    const fz = -s * d / 2;   // the face toward the road (three z = -Blender y)
    const face = (x, y, ww, hh, m) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(ww, hh), m); p.position.set(x, y, -fz * -1 + (s > 0 ? 0.02 : -0.02) * 1); p.position.z = s > 0 ? d / 2 + 0.02 : -d / 2 - 0.02; if (s < 0) p.rotation.y = Math.PI; p.userData.noInk = true; p.userData.noPrepass = !night ? false : true; g.add(p); return p; };
    // the face toward the road is the one at three z = +d/2 when the house is on the +y side (road is -y of it)
    for (const x of [-w / 2 + 1.6, w / 2 - 1.6]) { face(x, 1.7, 1.3, 1.5, wm[(i + 1) % 2]); face(x, 4.0, 1.2, 1.2, wm[i % 2]); }
    face(0, 4.0, 1.2, 1.2, wm[(i + 1) % 2]);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.2), K.mat([0.36, 0.18, 0.14], 0.7)); door.position.set(0, 1.25, s > 0 ? d / 2 + 0.025 : -d / 2 - 0.025); if (s < 0) door.rotation.y = Math.PI; door.userData.noInk = true; g.add(door);
    // porch: a deck with two steps and a small roof on posts
    const pz = s > 0 ? d / 2 : -d / 2, sg = s > 0 ? 1 : -1;
    g.add(pl(inked(new THREE.BoxGeometry(3.6, 0.36, 2.0), [0.62, 0.48, 0.38], 0.015), 0, 0.18, pz + sg * 1.0));
    g.add(pl(inked(new THREE.BoxGeometry(2.0, 0.18, 0.5), [0.62, 0.48, 0.38], 0.012), 0, 0.09, pz + sg * 2.25));
    for (const x of [-1.6, 1.6]) g.add(pl(inked(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 10), [0.95, 0.93, 0.90], 0.012), x, 1.66, pz + sg * 1.85));
    g.add(pl(inked(new THREE.BoxGeometry(4.0, 0.18, 2.3), ROOF[i % 3], 0.015), 0, 3.0, pz + sg * 1.1));
    // a path from the porch to the pavement
    K.box([cx - 0.7, s > 0 ? WALK + 0.2 : -11, 0.06], [cx + 0.7, s > 0 ? 11 : -WALK - 0.2, 0.075], K.mat(night ? [0.34, 0.32, 0.36] : [0.74, 0.70, 0.66], 0.9), { r: 0, cast: false });
    houses.push({ cx, s, porch: [cx, s * (11 - 1.0), 0.36], step: [cx, s * (11 - 2.25), 0.18] }); };
  let i = 0; for (const s of [1, -1]) for (const x of HOUSE_X) house(s > 0 ? x : x + 5, s, i++);
  { const h = houses.filter(q => q.s > 0).reduce((a, q) => Math.abs(q.cx - HOME[0]) < Math.abs(a.cx - HOME[0]) ? q : a); out.home = h; }
  // trees on the verges: trunks and round crowns in autumn colours; leaves on the ground and in the air
  const AUT = [[0.92, 0.52, 0.16], [0.88, 0.36, 0.14], [0.96, 0.74, 0.22], [0.74, 0.30, 0.16], [0.86, 0.62, 0.20]];
  const trees = [];
  for (const s of o.clear === false ? [-1, 1] : [1]) for (let x = -70; x < 116; x += 9 + 2 * r()) { const y = s * (WALK - 0.7), hh = 3.4 + 1.2 * r(); if (s > 0 && Math.abs(x - HOME[0]) < 6) continue; const g = K.group([x, y, 0]);
    g.add(pl(inked(new THREE.CylinderGeometry(0.12, 0.18, hh, 10), [0.30, 0.22, 0.18], 0.014), 0, hh / 2, 0));
    for (let k = 0; k < 5; k++) { const c = AUT[Math.floor(r() * AUT.length)], R = 1.1 + 0.6 * r(); const m = inked(new THREE.IcosahedronGeometry(R, 2), night ? c.map(v => v * 0.6) : c, 0.02, { shade: [0.78, 0.62, 0.62] }); m.position.set((r() - 0.5) * 1.8, hh + 0.6 + (r() - 0.2) * 1.4, (r() - 0.5) * 1.8); g.add(m); }
    trees.push([x, y]); }
  { const n = 5200, g0 = new THREE.PlaneGeometry(0.09, 0.06), im = new THREE.InstancedMesh(g0, new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), n), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (let k = 0; k < n; k++) { const [tx, ty] = trees[Math.floor(r() * trees.length)], a = r() * 6.28, d = 3.2 * Math.sqrt(r()); let x = tx + d * Math.cos(a), y = ty + d * Math.sin(a) * 1.4; if (Math.abs(y) < ROAD) y = y * (0.3 + 0.7 * r()); const z = Math.abs(y) < ROAD ? 0.004 : Math.abs(y) < WALK + 0.2 ? 0.125 : 0.065; e.set(-Math.PI / 2, 0, r() * 6.28); q.setFromEuler(e); m.compose(B(x, y, z), q, new THREE.Vector3(1, 1, 1)); im.setMatrixAt(k, m); const cc = lin(AUT[Math.floor(r() * AUT.length)]); im.setColorAt(k, c.setRGB(cc[0] * (night ? 0.35 : 0.9), cc[1] * (night ? 0.35 : 0.9), cc[2] * (night ? 0.35 : 0.9))); }
    im.material.userData.noToon = true; im.userData.noInk = true; im.userData.noPrepass = true; im.receiveShadow = true; K.root.add(im); }
  // dressing: lamps, hydrants, mailboxes, hedges and fences in front of the lawns
  const dress = (kind, at, rot = 0, opts = {}) => { const g = pieceGroup(kind, opts); g.position.copy(B(...at)); g.rotation.y = rot * Math.PI / 180; K.add(g, K.root); return g; };
  out.lamps = [];
  for (const s of o.clear === false ? [-1, 1] : [1]) for (let x = -60; x < 110; x += 26) { dress('lamp', [x + (s > 0 ? 13 : 0), s * (WALK - 0.25), 0.12], 0, { h: 4.2 }); out.lamps.push([x + (s > 0 ? 13 : 0), s * (WALK - 0.25), 4.5]); }
  for (const hs of houses) { if (hs.s < 0 && o.clear !== false) continue; if (!(hs.s > 0 && Math.abs(hs.cx - HOME[0]) < 0.5)) dress('mailbox', [hs.cx + 1.4, hs.s * (WALK + 0.5), 0.06], hs.s > 0 ? 180 : 0); if (hs.s > 0 && Math.abs(hs.cx - HOME[0]) < 0.5) {} else if (r() < 0.6) dress('hedge', [hs.cx - 3.8, hs.s * (WALK + 0.9), 0.06], 0, { w: 4.2, h: 0.9 }); else dress('fence', [hs.cx - 3.8, hs.s * (WALK + 0.9), 0.06], 0, { w: 4.0, c: night ? [0.46, 0.44, 0.42] : [0.74, 0.70, 0.66] }); }
  // the sky
  if (night) K.skyDome({ zenith: '#060a1c', mid: '#0f1630', horizon: '#2a2440', clouds: 0, r: 300 });
  else K.skyDome({ zenith: '#4778b4', mid: '#789ec4', horizon: '#c6a884', clouds: 0, r: 300 });
  out.lampLights = night ? out.lamps.map(([x, y, z]) => K.point([x, y - Math.sign(y) * 0.2, z - 0.3], [1.0, 0.78, 0.50], 7, 14)) : [];
  return out;
}


// a lower window of a far (+y) house, beside its porch on the side toward x, at least 5 m along from x (so a figure at x
// does not hide it) and under the verge trees' crowns: the spot for setOpts.win
export function windowNear(x) {
  const spots = HOUSE_X.flatMap(h => [h - 2.7, h + 2.7]).filter(w => Math.abs(w - x) >= 5);
  return [spots.reduce((a, w) => Math.abs(w - x) < Math.abs(a - x) ? w : a), 10.95, 1.75];
}

export async function build(stage, o = {}) {
  const S = street(stage, { state: o.state || 'day', clear: o.clear }), K = S.K;
  const out = o.dark ? -100 : o.blackoutF ?? 1e9, on = o.lightF ?? 1e9, ramp = (f, at, n) => Math.min(1, Math.max(0, (f - at) / n));
  let pane = null, glow = null;
  if (o.win) {   // the window that lights: a pane on the house front, its own warm light on the wall and the lawn
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.03, 0.03, 0.04) }); m.userData.noToon = true;
    pane = new THREE.Mesh(new THREE.PlaneGeometry(...WINDOW), m); pane.userData.noInk = true; pane.userData.noPrepass = true;
    pane.position.copy(B(o.win[0], o.win[1] - Math.sign(o.win[1]) * 0.03, o.win[2])); if (o.win[1] < 0) pane.rotation.y = Math.PI; K.root.add(pane);
    glow = K.point([o.win[0], o.win[1] - Math.sign(o.win[1]) * 1.2, o.win[2]], [1.0, 0.75, 0.45], 0, 16);
  }
  const named = (o.props || []).filter(p => p[0].includes('/')), P = named.length ? (await import('/styles/stick-man/kit/props/catalog.js')).propKit(stage, COLLIDE) : null;   // a catalog prop (one the stations made): at real size, solid
  if (P) await P.load([...new Set(named.map(p => p[0]))]);
  for (const [kind, x, y, yaw = 0, po] of o.props || []) { if (P && kind.includes('/')) { P.place(kind, [x, y, 0], yaw); continue; } const g = pieceGroup(kind, po || { c: 'red' }); g.position.copy(B(x, y, 0)); g.rotation.y = yaw * Math.PI / 180; K.add(g, K.root); }
  K.anim('world', K.group([0, 0, 0]), f => {
    const dark = ramp(f, out, 6), k = ramp(f, on, 6);
    for (const m of S.windows) m.color.setScalar(S.state === 'night' ? 0.85 - 0.8 * dark : 1);
    for (const l of S.lampLights) l.intensity = 7 * (1 - dark);
    if (pane) { pane.material.color.setRGB(0.03 + 0.97 * k, 0.03 + 0.77 * k, 0.04 + 0.44 * k); glow.intensity = 9 * k; }
  });
  K.props.world.userData.anim(0);
  return { props: K.props };
}

// the looks of the two states (light, grade, haze, look): a film spreads one into its act
const LOOK = { mblur: { px: 34, k: 0.45 }, ao: 0.5, aoRadius: 0.5, shadowRadius: 2.2, sat: 1.05, con: 1.04, vig: 0.12, bloom: 0.35, hot: 0.2, ink: 2.1, shafts: 0 };
export const LOOKS = {
  day: { look: LOOK,
    light: { sun: [1.0, 0.86, 0.68], power: 2.6, sky: [0.62, 0.70, 0.86], ground: [0.56, 0.44, 0.32], hemi: 1.0, fill: [0.7, 0.75, 0.9], fillPower: 0.35, lit: [1.03, 0.99, 0.95], shade: [0.74, 0.70, 0.84], lamp: 0.2 },
    grade: { exp: 1.0, lift: 0.012, sat: 1.04, haze: 0, shadow: { c: [0.16, 0.12, 0.18], k: 0.2 }, air: false },
    haze: { color: [0.86, 0.74, 0.62], near: 30, far: 160 } },
  night: { look: LOOK,
    light: { sun: [0.55, 0.62, 0.95], power: 0.7, sky: [0.16, 0.18, 0.32], ground: [0.20, 0.14, 0.12], hemi: 0.8, fill: [1.0, 0.66, 0.40], fillPower: 0.6, lit: [1.0, 0.94, 0.90], shade: [0.55, 0.52, 0.72], lamp: 0.9 },
    grade: { exp: 1.22, lift: 0.014, sat: 1.04, haze: 0, shadow: { c: [0.06, 0.05, 0.10], k: 0.2 }, air: false },
    haze: { color: [0.05, 0.06, 0.12], near: 25, far: 200 } },
};
