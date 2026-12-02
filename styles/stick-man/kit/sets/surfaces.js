// Toon surfaces (P1 quality round 5, the `surface` layer of a one-line draft): every world surface drawn with its own
// pattern in the kit's crisp cartoon look (flat tones, an ink edge, a light top edge), never a photo texture. Round 4's
// review: "plain colour-block surfaces, big bare floors". Rick's frames carry a pattern on every surface (carpets with
// borders and medallions, stone courses, banners), so each world gets: a patterned floor or ground, a patterned wall, a
// big decal on the floor where the lead stands (a rug, a runner, road markings, a path), wall trim, and a sky with
// shaded cartoon clouds (stars by night). Used only by kit/sets/worlds.js with setOpts.surface; no existing look reads it.
import * as THREE from 'three';
import { tex, rng } from '/styles/stick-man/kit/sets/kit.js';

const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const tone = (h, k, a = 1) => { const [r, g, b] = rgb(h).map(v => Math.max(0, Math.min(255, Math.round(v * k)))); return `rgba(${r},${g},${b},${a})`; };
const INK = a => `rgba(24,14,10,${a})`;
const hexOf = c => '#' + c.map(v => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('');

export const SKIN = {
  // floor boards: staggered joints, per-board tone, grain lines, a knot now and then, dark gaps, a light top edge
  boards: (c, seed = 1, rows = 7) => tex(512, 512, (g, w, h) => { const r = rng(seed), bh = h / rows;
    for (let j = 0; j < rows; j++) { let x = -r() * 200; while (x < w) { const L = 160 + 200 * r(), k = 0.84 + 0.3 * r(); g.fillStyle = tone(c, k); g.fillRect(x, j * bh, L, bh);
      for (let q = 0; q < 5; q++) { g.strokeStyle = tone(c, k * 0.72, 0.55); g.lineWidth = 1.2; const y = j * bh + 4 + r() * (bh - 8); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + L * 0.3, y + 5 * (r() - 0.5), x + L * 0.6, y + 5 * (r() - 0.5), x + L, y); g.stroke(); }
      if (r() < 0.3) { const kx = x + 20 + r() * (L - 40), ky = j * bh + bh / 2; g.fillStyle = tone(c, k * 0.6); g.beginPath(); g.ellipse(kx, ky, 9, 4, 0, 0, 7); g.fill(); g.strokeStyle = tone(c, k * 0.7, 0.6); g.beginPath(); g.ellipse(kx, ky, 16, 7, 0, 0, 7); g.stroke(); }
      g.fillStyle = INK(0.55); g.fillRect(x, j * bh, 3, bh); g.fillStyle = 'rgba(255,240,215,0.22)'; g.fillRect(x, j * bh + 3, L, 2); x += L; }
      g.fillStyle = INK(0.6); g.fillRect(0, j * bh, w, 3); } }),
  // an ornate rug or runner (rick's carpets): field, a wide border of lozenges between gold lines, a medallion, corner pieces, fringe
  rug: (field, band, gold, seed = 2, runner = false) => tex(1024, runner ? 256 : 640, (g, w, h) => { const r = rng(seed), b = h * (runner ? 0.2 : 0.13);
    g.fillStyle = band; g.fillRect(0, 0, w, h); g.fillStyle = field; g.fillRect(b, b, w - 2 * b, h - 2 * b);
    for (const k of [0.18, 0.82]) { g.strokeStyle = gold; g.lineWidth = 4; g.strokeRect(b * k, b * k, w - 2 * b * k, h - 2 * b * k); }
    g.fillStyle = gold; const lz = (x, y, s) => { g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s, y); g.lineTo(x, y + s); g.lineTo(x - s, y); g.closePath(); g.fill(); };
    for (let x = b; x < w - b; x += b * 0.9) { lz(x, b / 2, b * 0.22); lz(x, h - b / 2, b * 0.22); }
    for (let y = b; y < h - b; y += b * 0.9) { lz(b / 2, y, b * 0.22); lz(w - b / 2, y, b * 0.22); }
    g.fillStyle = tone(band.slice(0, 7), 1.15, 0.5); for (let i = 0; i < 60; i++) { const x = b + r() * (w - 2 * b), y = b + r() * (h - 2 * b); g.fillRect(x - 5, y - 1.5, 10, 3); g.fillRect(x - 1.5, y - 5, 3, 10); }
    const cx = w / 2, cy = h / 2, R = (h - 2 * b) * (runner ? 0.42 : 0.4);
    for (const [s, f] of [[1, band], [0.78, gold], [0.62, field], [0.42, band], [0.22, gold]]) { g.fillStyle = f; g.beginPath(); g.moveTo(cx - R * 2.1 * s, cy); g.lineTo(cx, cy - R * s); g.lineTo(cx + R * 2.1 * s, cy); g.lineTo(cx, cy + R * s); g.closePath(); g.fill(); }
    if (runner) for (const dx of [-0.32, 0.32]) { g.fillStyle = gold; lz(cx + dx * w, cy, R * 0.6); g.fillStyle = band; lz(cx + dx * w, cy, R * 0.35); }
    else for (const [x, y] of [[b, b], [w - b, b], [b, h - b], [w - b, h - b]]) { g.fillStyle = band; g.beginPath(); g.arc(x, y, R * 0.7, 0, 7); g.fill(); g.fillStyle = gold; g.beginPath(); g.arc(x, y, R * 0.4, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(245,235,215,0.9)'; g.lineWidth = 2; for (let y = 2; y < h; y += 7) { g.beginPath(); g.moveTo(0, y); g.lineTo(9, y); g.moveTo(w - 9, y); g.lineTo(w, y); g.stroke(); } }),
  // wallpaper: soft stripes and a damask-like motif on a diamond lattice
  damask: (c, motif) => tex(512, 512, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 64) { g.fillStyle = tone(c, 1.06); g.fillRect(x, 0, 30, h); }
    const fleur = (x, y, s) => { g.fillStyle = motif; g.beginPath(); g.ellipse(x, y - s * 0.5, s * 0.22, s * 0.5, 0, 0, 7); g.fill();
      for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * s * 0.42, y - s * 0.1, s * 0.16, s * 0.42, d * 0.7, 0, 7); g.fill(); }
      g.fillRect(x - s * 0.45, y + s * 0.18, s * 0.9, s * 0.12); g.beginPath(); g.moveTo(x, y + s * 0.35); g.lineTo(x + s * 0.18, y + s * 0.7); g.lineTo(x, y + s * 1.0); g.lineTo(x - s * 0.18, y + s * 0.7); g.fill(); };
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) fleur(i * 128 + (j % 2) * 64 + 32, j * 128 + 48, 34);
    g.strokeStyle = motif; g.globalAlpha = 0.35; g.lineWidth = 2; for (let k = -w; k < w * 2; k += 64) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); } g.globalAlpha = 1; }),
  // stone courses (ashlar): blocks of mixed width, a light top-left edge, a dark bottom-right edge, a chip or a crack
  ashlar: (c, mortar, seed = 4, rows = 8) => tex(512, 512, (g, w, h) => { const r = rng(seed), bh = h / rows; g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    for (let j = 0; j < rows; j++) { let x = -r() * 120; while (x < w) { const L = 90 + 110 * r(), k = 0.86 + 0.24 * r(), y = j * bh;
      g.fillStyle = tone(c, k); g.fillRect(x + 3, y + 3, L - 6, bh - 6); g.fillStyle = tone(c, k * 1.18); g.fillRect(x + 3, y + 3, L - 6, 4); g.fillRect(x + 3, y + 3, 4, bh - 6);
      g.fillStyle = tone(c, k * 0.68); g.fillRect(x + 3, y + bh - 8, L - 6, 5); g.fillRect(x + L - 8, y + 3, 5, bh - 6);
      if (r() < 0.25) { g.strokeStyle = INK(0.45); g.lineWidth = 1.5; g.beginPath(); let px = x + L * r(), py = y + 6; g.moveTo(px, py); for (let q = 0; q < 3; q++) { px += (r() - 0.5) * 20; py += bh / 4; g.lineTo(px, py); } g.stroke(); }
      x += L; } } }),
  // brick with per-brick tone, a burnt brick now and then, a light top edge and a shaded underside
  brick: (c, mortar, seed = 5) => tex(512, 512, (g, w, h) => { const r = rng(seed), bh = h / 14, bw = w / 5; g.fillStyle = mortar; g.fillRect(0, 0, w, h);
    for (let j = 0; j < 14; j++) for (let i = -1; i < 6; i++) { const x = i * bw + (j % 2) * bw / 2, y = j * bh, k = r() < 0.12 ? 0.62 : 0.85 + 0.28 * r();
      g.fillStyle = tone(c, k); g.fillRect(x + 3, y + 3, bw - 6, bh - 6); g.fillStyle = tone(c, k * 1.2); g.fillRect(x + 3, y + 3, bw - 6, 3); g.fillStyle = tone(c, k * 0.7); g.fillRect(x + 3, y + bh - 6, bw - 6, 3); } }),
  // marble checker: two stones, veins, grout
  marble: (a, b, seed = 6, n = 4) => tex(512, 512, (g, w, h) => { const r = rng(seed), s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = (i + j) % 2 ? a : b; g.fillStyle = tone(c, 0.95 + 0.1 * r()); g.fillRect(i * s, j * s, s, s);
      g.strokeStyle = (i + j) % 2 ? tone(a, 0.78, 0.6) : tone(b, 1.35, 0.5); g.lineWidth = 1.5; for (let v = 0; v < 2; v++) { g.beginPath(); let x = i * s + r() * s, y = j * s; g.moveTo(x, y); for (let q = 0; q < 4; q++) { x += (r() - 0.5) * s * 0.5; y += s / 4; g.lineTo(x, y); } g.stroke(); } }
    g.strokeStyle = INK(0.45); g.lineWidth = 3; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } }),
  // carpet tiles (offices): quarter-turned tiles of fine lines, fleck
  carpet: (a, b, seed = 7, n = 4) => tex(512, 512, (g, w, h) => { const r = rng(seed), s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const c = (i * 3 + j) % 5 === 0 ? b : a; g.fillStyle = tone(c, 0.94 + 0.1 * r()); g.fillRect(i * s, j * s, s, s); g.strokeStyle = tone(c, 0.82, 0.7); g.lineWidth = 2;
      for (let q = 6; q < s; q += 8) { g.beginPath(); if ((i + j) % 2) { g.moveTo(i * s + q, j * s); g.lineTo(i * s + q, j * s + s); } else { g.moveTo(i * s, j * s + q); g.lineTo(i * s + s, j * s + q); } g.stroke(); } }
    for (let k = 0; k < 900; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.12)'; g.fillRect(r() * w, r() * h, 2, 2); }
    g.strokeStyle = INK(0.25); g.lineWidth = 2; for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.moveTo(0, i * s); g.lineTo(w, i * s); g.stroke(); } }),
  // asphalt: aggregate, tar-sealed cracks, a patch, an oil stain
  asphalt: (c, seed = 8) => tex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 3500; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,250,240,0.10)' : 'rgba(0,0,0,0.16)'; g.fillRect(r() * w, r() * h, 2 + r() * 2, 2 + r() * 2); }
    for (let k = 0; k < 2; k++) { const x = r() * w * 0.7, y = r() * h * 0.7, pw = 60 + 90 * r(), ph = 40 + 70 * r(); g.fillStyle = tone(c, 0.82); g.fillRect(x, y, pw, ph); g.strokeStyle = INK(0.4); g.lineWidth = 2; g.strokeRect(x, y, pw, ph); }
    g.fillStyle = 'rgba(10,8,14,0.22)'; for (let k = 0; k < 3; k++) { g.beginPath(); g.ellipse(r() * w, r() * h, 20 + 30 * r(), 10 + 14 * r(), r() * 3, 0, 7); g.fill(); }
    g.strokeStyle = INK(0.6); for (let k = 0; k < 9; k++) { g.lineWidth = 2 + 3 * r(); g.beginPath(); let x = r() * w, y = r() * h; g.moveTo(x, y); for (let q = 0; q < 7; q++) { x += (r() - 0.5) * 70; y += (r() - 0.5) * 70; g.lineTo(x, y); } g.stroke(); } }),
  // grass: hue blotches, toon blade tufts, clover, a few tiny flowers
  grass: (c, seed = 9) => tex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 40; k++) { g.fillStyle = r() < 0.5 ? tone(c, 1.12, 0.45) : r() < 0.5 ? tone(c, 0.82, 0.45) : 'rgba(200,190,80,0.25)'; g.beginPath(); g.ellipse(r() * w, r() * h, 30 + 60 * r(), 18 + 40 * r(), r() * 3, 0, 7); g.fill(); }
    for (let k = 0; k < 520; k++) { const x = r() * w, y = r() * h, s = 5 + 6 * r(); g.strokeStyle = r() < 0.55 ? tone(c, 0.62, 0.9) : tone(c, 1.3, 0.9); g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - s * 0.5, y - s); g.lineTo(x, y); g.lineTo(x + s * 0.5, y - s); g.moveTo(x, y); g.lineTo(x, y - s * 1.2); g.stroke(); }
    for (let k = 0; k < 36; k++) { const x = r() * w, y = r() * h, f = ['#fff6e0', '#ffd84a', '#ff8fb0', '#b9a2ff'][Math.floor(r() * 4)]; g.fillStyle = f; for (let p = 0; p < 4; p++) { g.beginPath(); g.arc(x + 3 * Math.cos(p * 1.57), y + 3 * Math.sin(p * 1.57), 2.4, 0, 7); g.fill(); } g.fillStyle = '#e0a020'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); } }),
  // a dirt path with pebbles (each a dark rim and a light spot)
  dirt: (c, seed = 10) => tex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let k = 0; k < 30; k++) { g.fillStyle = r() < 0.5 ? tone(c, 1.1, 0.4) : tone(c, 0.85, 0.4); g.beginPath(); g.ellipse(r() * w, r() * h, 20 + 50 * r(), 10 + 25 * r(), r() * 3, 0, 7); g.fill(); }
    for (let k = 0; k < 160; k++) { const x = r() * w, y = r() * h, s = 3 + 6 * r(); g.fillStyle = tone(c, 0.66); g.beginPath(); g.ellipse(x, y + 1.5, s, s * 0.7, 0, 0, 7); g.fill(); g.fillStyle = tone(c, 1.15 + 0.2 * r()); g.beginPath(); g.ellipse(x, y, s, s * 0.7, 0, 0, 7); g.fill(); } }),
  // pavers: offset slabs with a light top edge (pavements, plazas)
  pavers: (c, seed = 11, n = 6) => tex(512, 512, (g, w, h) => { const r = rng(seed), s = w / n; g.fillStyle = INK(0.7); g.fillRect(0, 0, w, h);
    for (let j = 0; j < n; j++) for (let i = -1; i < n + 1; i++) { const x = i * s + (j % 2) * s / 2, k = 0.86 + 0.2 * r(); g.fillStyle = tone(c, k); g.fillRect(x + 3, j * s + 3, s - 6, s - 6); g.fillStyle = tone(c, k * 1.15); g.fillRect(x + 3, j * s + 3, s - 6, 3); } }),
  // terracotta quarry tiles (rooftops, terraces)
  quarry: (c, seed = 12, n = 5) => tex(512, 512, (g, w, h) => { const r = rng(seed), s = w / n; g.fillStyle = '#d8c8b0'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = 0.82 + 0.3 * r(); g.fillStyle = tone(c, k); g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); g.fillStyle = tone(c, k * 0.8, 0.5); g.beginPath(); g.arc(i * s + s * r(), j * s + s * r(), 6 + 12 * r(), 0, 7); g.fill(); } }),
  // a tall wall panel (offices): pale boards with seams and a coloured dado band
  panels: (c, band, seed = 13) => tex(512, 512, (g, w, h) => { const r = rng(seed); g.fillStyle = c; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 128) { g.fillStyle = tone(c, 0.96 + 0.06 * r()); g.fillRect(x + 2, 0, 124, h); g.fillStyle = INK(0.18); g.fillRect(x, 0, 2, h); }
    g.fillStyle = band; g.fillRect(0, h * 0.62, w, h * 0.1); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, h * 0.62, w, 3); }),
};

// a flat decal on the floor (a rug, a runner, a path, markings): w along x, d along y, at z (above the floor)
export function decal(K, [x, y], w, d, map, { z = 0.006, yaw = 0, rough = 0.95 } = {}) {
  return K.card([x, y, z], w, d, map, { rotX: -90, rotZ: yaw, rough, env: 0.3 });
}

// a cartoon sky dome that rides the camera (as K.skyDome: back-faced, never culled, no fog, no depth write): a gradient,
// puffy clouds with a shaded underside and a lit rim in the sun's colour, stars and a moon by night
export function toonSky(K, { zenith, mid, horizon, clouds = 14, stars = 0, moon = false, rim = '#ffffff', seed = 21, r = 300 }) {
  const t = tex(2048, 1024, (g, w, h) => { const q = rng(seed), gr = g.createLinearGradient(0, 0, 0, h / 2); gr.addColorStop(0, zenith); gr.addColorStop(0.62, mid); gr.addColorStop(1, horizon);
    g.fillStyle = gr; g.fillRect(0, 0, w, h / 2); g.fillStyle = horizon; g.fillRect(0, h / 2, w, h / 2);
    for (let i = 0; i < stars; i++) { const a = 0.4 + 0.6 * q(); g.fillStyle = `rgba(255,248,230,${a})`; const x = q() * w, y = q() * h * 0.36, s = q() < 0.08 ? 2.6 : 1.3; g.fillRect(x - s / 2, y - s / 2, s, s); }
    if (moon) { g.fillStyle = 'rgba(255,245,215,0.18)'; g.beginPath(); g.arc(w * 0.62, h * 0.2, 46, 0, 7); g.fill(); g.fillStyle = '#fff4d8'; g.beginPath(); g.arc(w * 0.62, h * 0.2, 26, 0, 7); g.fill(); }
    for (let i = 0; i < clouds; i++) { const cx = q() * w, cy = h * (0.22 + 0.22 * q()), s = 16 + 30 * q(), n = 4 + Math.floor(4 * q()), body = stars ? 'rgba(70,60,110,0.85)' : '#ffffff';
      g.fillStyle = stars ? 'rgba(30,24,60,0.6)' : 'rgba(150,165,205,0.85)'; g.beginPath(); g.ellipse(cx, cy + s * 0.25, s * n * 0.36, s * 0.32, 0, 0, 7); g.fill();
      for (let k = 0; k < n; k++) { const x = cx + (k - (n - 1) / 2) * s * 0.6, y = cy - Math.abs(Math.sin(k * 1.7 + i)) * s * 0.45, rr = s * (0.42 + 0.22 * q());
        g.fillStyle = rim; g.beginPath(); g.arc(x, y - 2, rr, 0, 7); g.fill(); g.fillStyle = body; g.beginPath(); g.arc(x, y + 1, rr * 0.94, 0, 7); g.fill(); }
      g.fillStyle = stars ? 'rgba(40,32,80,0.5)' : 'rgba(170,185,220,0.75)'; g.fillRect(cx - s * n * 0.33, cy + s * 0.12, s * n * 0.66, s * 0.16); } });
  const m = new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, depthWrite: false, fog: false }); m.userData.noToon = true;
  const d = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 24), m); d.frustumCulled = false; d.renderOrder = -10; d.userData.noPrepass = true; d.userData.noInk = true;
  d.onBeforeRender = (rd, sc, cam) => { d.position.copy(cam.position); d.updateMatrixWorld(); d.modelViewMatrix.multiplyMatrices(cam.matrixWorldInverse, d.matrixWorld); };
  K.root.add(d); return d;
}

// the skins of each world: the materials kit/sets/worlds.js swaps in, and the trim and decals it adds after the world is built
export function skins(K, world) {
  const M = (map, rep, rough = 0.85, c = [1, 1, 1]) => K.mat(c, rough, { map, repeat: rep });
  const S = {
    home: () => ({ floor: M(SKIN.boards('#b07848', 31), [10, 8], 0.6), wall: M(SKIN.damask('#4f7f7a', 'rgba(232,206,140,0.55)'), [10, 2]),
      dress() { K.box([-9, 4.38, 0], [15, 4.46, 1.05], M(SKIN.boards('#6a3e24', 33, 4), [16, 1], 0.6)); K.box([-9, 4.3, 1.02], [15, 4.47, 1.1], K.mat([0.42, 0.24, 0.14], 0.5));
        decal(K, [2.2, 0.6], 6.4, 3.6, SKIN.rug('#7a1e22', '#1f2d5a', '#d9a640', 34)); decal(K, [10.4, 1.4], 3.2, 2.0, SKIN.rug('#2c4a6a', '#8a2a24', '#e0b050', 35)); } }),
    office: () => ({ floor: M(SKIN.carpet('#6f7f96', '#556580', 41), [10, 7], 0.95), wall: M(SKIN.panels('#e8ecef', '#3f6fae', 42), [12, 1.5], 0.8),
      dress() { decal(K, [3.4, -0.4], 14, 1.6, SKIN.rug('#3f5f8a', '#22344f', '#e3c070', 43, true)); } }),
    nature: () => ({ ground: M(SKIN.grass('#6f9a3e', 51), [36, 36], 1), path: M(SKIN.dirt('#b49067', 52), [30, 1], 1),
      sky: () => toonSky(K, { zenith: '#4f7fc4', mid: '#9fbde0', horizon: '#ffcf8a', clouds: 16, rim: '#ffe2b0', seed: 53 }) }),
    hall: () => ({ floor: M(SKIN.marble('#efe4cc', '#8a3a2a', 61), [12, 10], 0.3), wall: M(SKIN.ashlar('#b8a68e', '#6a5a4a', 62), [10, 3], 0.85),
      dress() { decal(K, [3.0, -0.6], 26, 2.0, SKIN.rug('#9a1a1c', '#1d2b5e', '#e3b048', 63, true), { z: 0.03 }); decal(K, [3.0, 3.0], 12, 3.2, SKIN.rug('#1d2b5e', '#9a1a1c', '#e3b048', 64)); } }),
    ruins: () => ({ ground: M(SKIN.asphalt('#7d7068', 71), [26, 26], 0.95), shell: (c, i, w, h) => M(SKIN.brick(hexOf(c.map(v => v * 1.15)), '#5a4a40', 72 + i), [w / 1.6, h / 1.4], 0.9),
      dress() { for (let x = -30; x < 50; x += 5) K.box([x, -0.08, 0.001], [x + 2.4, 0.08, 0.004], K.mat([0.85, 0.78, 0.5], 0.9), { r: 0, cast: false });
        for (let x = 1; x < 7; x += 0.9) K.box([x, -3.4, 0.001], [x + 0.45, -1.6, 0.004], K.mat([0.88, 0.85, 0.8], 0.9), { r: 0, cast: false }); },
      sky: () => toonSky(K, { zenith: '#5d708c', mid: '#c4906a', horizon: '#f6b46a', clouds: 12, rim: '#ffc890', seed: 73 }) }),
    rooftop: () => ({ floor: M(SKIN.quarry('#b0604a', 81), [22, 7], 0.85), parapet: M(SKIN.brick('#8a4a40', '#4a3438', 82), [40, 1], 0.85),
      dress() { decal(K, [3.0, 0.4], 5.4, 3.2, SKIN.rug('#5a2a6a', '#e08a3a', '#ffd070', 83)); },
      sky: () => toonSky(K, { zenith: '#1e1650', mid: '#6a3a8a', horizon: '#ff9a8a', clouds: 9, stars: 160, rim: '#ffb090', seed: 84 }) }),
    city: () => ({ road: M(SKIN.asphalt('#3a3448', 91), [20, 4], 0.4), walk: M(SKIN.pavers('#6a6478', 92), [40, 1.2], 0.7), facade: (c, w, h) => M(SKIN.brick(hexOf(c), '#1a1424', 93), [w / 1.6, h / 1.4], 0.8),
      dress() { for (let x = 0.4; x < 7.4; x += 0.7) K.box([x, -3.6, 0.001], [x + 0.38, -1.4, 0.004], K.mat([0.92, 0.9, 0.86], 0.6), { r: 0, cast: false });
        for (const [x, y] of [[-4, -2.2], [9.5, 1.4]]) { K.cyl([x, y, 0.004], 0.42, 0.01, K.mat([0.2, 0.18, 0.22], 0.4, { metal: 0.6 }), { cast: false }); K.torus([x, y, 0.012], 0.4, 0.02, K.mat([0.35, 0.32, 0.36], 0.4, { metal: 0.6 })); } },
      sky: () => toonSky(K, { zenith: '#090722', mid: '#24124a', horizon: '#7a2c6a', clouds: 6, stars: 220, moon: true, rim: '#c070b0', seed: 94 }) }),
  };
  return S[world] ? S[world]() : {};
}
export const SKIN_WORLDS = ['home', 'office', 'nature', 'hall', 'ruins', 'rooftop', 'city'];
