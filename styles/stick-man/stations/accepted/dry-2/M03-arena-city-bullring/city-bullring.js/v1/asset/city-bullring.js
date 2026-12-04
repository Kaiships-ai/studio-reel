export const PLACE = {"name":"city bullring arena","words":["city bullring","city bullring arena","bullring arena","bull ring arena","city plaza de toros"],"time":"day","era":"today, a city in Spain","dark":true,"practicals":[[-2,6.5,2.6],[10,6.5,2.6],[-6,22.31,19.4],[14,22.31,19.4]],"lightAt":[4,6.85,2.75],"srcR":0.35,"about":"the arena of a big city bullring in Spain by day: raked ochre sand with two chalk rings, the red plank barrier with the bull gate and two shields, an ochre wall, stone tiers of seats with a sparse crowd, and a gallery of brick and stone arches under a tiled roof"};
import { planks, brushwork } from '/styles/stick-man/kit/props/craft/textures.js';
import { extrude } from '/styles/stick-man/kit/props/craft/mesh.js';

const CX = 4, CY = -19;
const RB = 24, RW = 26, STEPS = 14, RUN = 1.0, RISE = 0.7;
const ZT = 2.2 + STEPS * RISE;
const RA = 41.5, NA = 56, HA = 6, AW = 0.85, SPRING = 3.4, SILL = 0.9;
const INKC = 'rgba(51,26,23,0.85)';

export async function make(c) {
  const { THREE, K, r, tex } = c;
  const DS = THREE.DoubleSide, W1 = [1, 1, 1];
  const mat = (map, rough = 0.85, o = {}) => K.mat(W1, rough, { map, ...o });
  const dbl = (col, rough = 0.85, o = {}) => K.mat(col, rough, { side: DS, ...o });
  const onRing = (rad, deg) => { const a = deg * Math.PI / 180; return [CX + rad * Math.cos(a), CY + rad * Math.sin(a)]; };
  const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { g.fillStyle = r() > 0.5 ? `rgba(255,246,226,${a})` : `rgba(80,52,36,${a})`; g.beginPath(); g.ellipse(r() * w, r() * h, 4 + 24 * r(), 3 + 10 * r(), r() * 3, 0, 7); g.fill(); } };

  const sand = tex(1024, 1024, (g, w, h) => {
    g.fillStyle = 'rgb(222,184,124)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { g.fillStyle = r() > 0.5 ? `rgba(245,222,180,${0.05 + 0.06 * r()})` : `rgba(170,120,70,${0.04 + 0.05 * r()})`; g.beginPath(); g.ellipse(r() * w, r() * h, 60 + 140 * r(), 30 + 70 * r(), r() * 3, 0, 7); g.fill(); }
    for (let y = 0; y < h; y += 8) { g.strokeStyle = (y / 8) % 2 ? 'rgba(255,240,206,0.16)' : 'rgba(132,88,46,0.13)'; g.lineWidth = 2.5; g.beginPath();
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + 2.5 * Math.sin(x / w * Math.PI * 4 + y / 70)); g.stroke(); }
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; g.fillStyle = 'rgba(120,80,44,0.22)'; g.beginPath(); g.ellipse(x, y, 7 + 6 * r(), 4 + 3 * r(), r() * 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(250,232,196,0.25)'; g.beginPath(); g.ellipse(x + 3, y - 3, 6, 2.5, 0, 0, 7); g.fill(); }
    for (let i = 0; i < 500; i++) { g.fillStyle = r() > 0.5 ? 'rgba(110,76,48,0.35)' : 'rgba(250,236,210,0.4)'; g.fillRect(r() * w, r() * h, 2, 2); }
  }, { repeat: [40, 40] });

  const wallTex = tex(1024, 128, (g, w, h) => { g.fillStyle = '#d9a95b'; g.fillRect(0, 0, w, h); brushwork(g, w, h, r, { blobs: 20, strokes: 60, a: 0.08 });
    g.fillStyle = '#8c2a22'; g.fillRect(0, 0, w, 16); g.fillStyle = '#6e4e36'; g.fillRect(0, h - 18, w, 18);
    g.strokeStyle = INKC; g.lineWidth = 2; for (const y of [16, h - 18]) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }, { repeat: [24, 1] });

  const ROWS = STEPS * 2 + 1, RH = 40, TW = 2048, TH = ROWS * RH;
  const rowY = s => TH - (s + 1) * RH;   // the canvas top of profile segment s (v = 0 is the canvas bottom)
  const CLOTH = ['#8c2a22', '#d9a95b', '#e8dcc4', '#5a4632', '#4f6f96', '#c47a4a', '#6f7f5a', '#b8486a', '#7a6a9a'];
  const SKIN = ['#e2b48c', '#c68e64', '#9a6a48', '#f0c8a0'];
  const tiers = tex(TW, TH, (g, w, h) => {
    for (let s = 0; s < ROWS; s++) { const tread = s % 2 === 0, k = 0.96 + 0.06 * r();
      g.fillStyle = tread ? `rgb(${232 * k | 0},${220 * k | 0},${196 * k | 0})` : `rgb(${196 * k | 0},${160 * k | 0},${120 * k | 0})`; g.fillRect(0, rowY(s), w, RH);
      if (tread) { g.fillStyle = 'rgba(90,70,50,0.35)'; g.fillRect(0, rowY(s) + RH - 4, w, 4); }
      else { g.fillStyle = 'rgba(255,246,226,0.35)'; g.fillRect(0, rowY(s), w, 3); } }
    speck(g, w, h, 260, 0.05);
    const aisles = [w * 0.25, w * 0.75];
    for (const ax of aisles) { g.fillStyle = 'rgb(236,226,204)'; g.fillRect(ax - 34, 0, 68, h);
      g.strokeStyle = 'rgba(90,70,50,0.45)'; g.lineWidth = 2; for (let y = RH / 2; y < h; y += RH / 2) { g.beginPath(); g.moveTo(ax - 34, y); g.lineTo(ax + 34, y); g.stroke(); }
      g.strokeStyle = '#8c2a22'; g.lineWidth = 5; for (const dx of [-34, 34]) { g.beginPath(); g.moveTo(ax + dx, 0); g.lineTo(ax + dx, h); g.stroke(); } }
    for (let s = 0; s < ROWS - 2; s += 2) for (let x = 20; x < w - 20; x += 38 + 8 * r()) {
      if (aisles.some(ax => Math.abs(x - ax) < 60) || r() > 0.42) continue;
      const base = rowY(s) + RH * 0.55, bw = 22 + 8 * r(), bh = 30 + 6 * r();
      g.fillStyle = CLOTH[Math.floor(r() * CLOTH.length)]; g.beginPath(); g.roundRect(x - bw / 2, base - bh, bw, bh, 8); g.fill();
      g.strokeStyle = 'rgba(51,26,23,0.5)'; g.lineWidth = 2; g.stroke();
      g.fillStyle = SKIN[Math.floor(r() * SKIN.length)]; g.beginPath(); g.arc(x, base - bh - 8, 9, 0, 7); g.fill(); g.stroke();
      if (r() < 0.25) { g.fillStyle = r() < 0.5 ? '#e8dcc4' : '#5a4632'; g.beginPath(); g.ellipse(x, base - bh - 14, 14, 4, 0, 0, 7); g.fill(); g.fillRect(x - 7, base - bh - 22, 14, 8); } }
  }, { repeat: [8, 1] });

  const backTex = tex(1024, 256, (g, w, h) => { g.fillStyle = '#5a4632'; g.fillRect(0, 0, w, h);
    for (let x = 10; x < w; x += 22 + 14 * r()) { if (r() > 0.55) continue; const hh = 70 + 30 * r();
      g.fillStyle = `rgba(${150 + 60 * r() | 0},${110 + 40 * r() | 0},${80 + 30 * r() | 0},0.5)`; g.beginPath(); g.roundRect(x - 11, h - hh, 22, hh, 9); g.fill(); g.beginPath(); g.arc(x, h - hh - 10, 9, 0, 7); g.fill(); }
    const gr = g.createLinearGradient(0, 0, 0, h * 0.5); gr.addColorStop(0, 'rgba(60,44,32,0.6)'); gr.addColorStop(1, 'rgba(60,44,32,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h * 0.5); }, { repeat: [20, 1] });

  const tiles = tex(512, 128, (g, w, h) => { g.fillStyle = 'rgb(120,40,30)'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, 'rgb(130,44,32)'); gr.addColorStop(0.5, 'rgb(196,96,66)'); gr.addColorStop(1, 'rgb(116,38,28)');
      g.fillStyle = gr; g.beginPath(); g.roundRect(x + 2, 0, 28, h, 12); g.fill(); g.strokeStyle = INKC; g.lineWidth = 2; g.stroke(); } }, { repeat: [220, 2] });

  const S = 2 * RA * Math.sin(Math.PI / NA), AWD = 512, AHD = Math.round(AWD * HA / S), PX = AWD / S;
  const ax = x => (x + S / 2) * PX, az = z => AHD - z * PX;
  const archTex = tex(AWD, AHD, (g, w, h) => {
    g.fillStyle = '#d9a95b'; g.fillRect(0, 0, w, h);
    const bh = 0.16 * PX, bw = 0.34 * PX;
    for (let y = 0, j = 0; y < h; y += bh, j++) for (let x = -(j % 2) * bw / 2; x < w; x += bw) { const k = 0.88 + 0.2 * r();
      g.fillStyle = `rgb(${217 * k | 0},${150 * k | 0},${86 * k | 0})`; g.fillRect(x + 1.5, y + 1.5, bw - 3, bh - 3); }
    brushwork(g, w, h, r, { blobs: 16, strokes: 40, a: 0.07 });
    for (const cx of [-S / 4, S / 4]) {
      const X = ax(cx), Y = az(SPRING), R1 = AW * PX, R2 = (AW + 0.32) * PX, n = 11;
      for (let k = 0; k < n; k++) { const a0 = Math.PI + k * Math.PI / n, a1 = a0 + Math.PI / n;
        g.fillStyle = k % 2 ? '#e8dcc4' : '#8c2a22'; g.beginPath(); g.arc(X, Y, R2, a0, a1); g.arc(X, Y, R1, a1, a0, true); g.closePath(); g.fill(); g.strokeStyle = INKC; g.lineWidth = 1.5; g.stroke(); }
      for (const s of [-1, 1]) { g.fillStyle = '#e8dcc4'; g.fillRect(X + s * R1 - (s < 0 ? 0.3 * PX : 0), az(SPRING), 0.3 * PX, 0.14 * PX); }
      g.fillStyle = '#8c2a22'; g.beginPath(); const ly = az(SPRING + AW + 0.75); g.moveTo(X, ly - 12); g.lineTo(X + 12, ly); g.lineTo(X, ly + 12); g.lineTo(X - 12, ly); g.closePath(); g.fill(); g.stroke(); }
    g.fillStyle = '#e8dcc4'; g.fillRect(0, az(SILL), w, 0.14 * PX); g.fillRect(0, az(HA), w, (HA - 5.3) * PX);
    g.fillStyle = '#5a4632'; for (let x = 4; x < w; x += 18) g.fillRect(x, az(5.42), 9, 0.1 * PX);
    g.fillStyle = '#8c2a22'; g.fillRect(0, az(5.3), w, 0.08 * PX);
    g.strokeStyle = INKC; g.lineWidth = 2; for (const z of [SILL, SILL - 0.14, 5.3, HA - 0.02]) { g.beginPath(); g.moveTo(0, az(z)); g.lineTo(w, az(z)); g.stroke(); }
    const gr = g.createLinearGradient(0, az(SILL), 0, h); gr.addColorStop(0, 'rgba(110,70,40,0)'); gr.addColorStop(1, 'rgba(110,70,40,0.3)'); g.fillStyle = gr; g.fillRect(0, az(SILL), w, h - az(SILL));
  });

  const sign = tex(512, 128, (g, w, h) => { g.fillStyle = '#e8dcc4'; g.fillRect(0, 0, w, h); speck(g, w, h, 20, 0.05);
    g.fillStyle = '#8c2a22'; g.font = '900 84px InterReel, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('TORIL', w / 2, h / 2 + 4);
    g.strokeStyle = INKC; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6); });
  const flag = tex(128, 80, (g, w, h) => { g.fillStyle = '#b0302a'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8b84a'; g.fillRect(0, h * 0.25, w, h * 0.5); g.strokeStyle = INKC; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3); });

  K.box([-76, -80, -0.05], [84, 80, 0], mat(sand, 0.97), { r: 0, cast: false });
  const chalk = dbl([0.91, 0.87, 0.79], 0.95);
  for (const rad of [RB - 7, RB - 9]) { const o = new THREE.Mesh(new THREE.RingGeometry(rad - 0.06, rad + 0.06, 256), chalk); o.rotation.x = -Math.PI / 2; o.position.copy(c.B(CX, CY, 0.004)); K.add(o, K.root, { cast: false }); }

  const red = planks({ base: [0.55, 0.16, 0.13], n: 6, seed: 61 });
  for (const t of [red.map, red.normal]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(100, 1); }
  const barM = dbl(W1, 0.75, { map: red.map }); barM.normalMap = red.normal;
  K.cyl([CX, CY, 0.7], RB, 1.4, barM, { open: true, seg: 256 });
  const ring = (rad, z0, dr, dz) => [[rad - dr, z0], [rad + 0.02, z0], [rad + 0.02, z0 + dz], [rad - dr, z0 + dz], [rad - dr, z0]];
  const railM = dbl([0.36, 0.12, 0.1], 0.6), pale = dbl([0.91, 0.86, 0.77], 0.85), brown = dbl([0.35, 0.27, 0.2], 0.85);
  K.lathe([CX, CY, 0], ring(RB, 1.38, 0.14, 0.1), railM, { seg: 256 });
  K.lathe([CX, CY, 0], ring(RB, 0.36, 0.2, 0.08), pale, { seg: 256 });

  const gateP = planks({ base: [0.42, 0.12, 0.1], n: 5, seed: 67 }), gateM = mat(gateP.map, 0.75); gateM.normalMap = gateP.normal;
  const iron = K.mat([0.26, 0.19, 0.17], 0.5, { metal: 0.4 });
  { const [gx, gy] = onRing(RB - 0.06, 90), g = K.group([gx, gy, 0], 0);
    for (const s of [-1, 1]) { const x0 = s < 0 ? -1.25 : 0.01, x1 = s < 0 ? -0.01 : 1.25;
      K.box([x0, -0.1, 0], [x1, 0, 1.5], gateM, { r: 0.015, parent: g });
      for (const z of [0.35, 1.15]) K.box([x0 + 0.05, -0.13, z - 0.04], [x1 - 0.05, -0.1, z + 0.04], iron, { r: 0.01, parent: g });
      K.box([s * 1.25 - 0.1, -0.14, 0], [s * 1.25 + 0.1, 0.02, 1.62], brown, { r: 0.02, parent: g }); }
    K.box([-0.04, -0.16, 0.7], [0.04, -0.1, 0.85], iron, { r: 0.01, parent: g }); }

  for (const deg of [69.6, 110.4]) { const [bx, by] = onRing(RB - 1, deg), g = K.group([bx, by, 0], deg - 90);
    K.box([-0.95, -0.08, 0], [0.95, 0, 1.62], barM, { r: 0.02, parent: g });
    K.box([-0.97, -0.1, 1.55], [0.97, 0.02, 1.7], railM, { r: 0.02, parent: g });
    K.box([-0.95, -0.09, 0.0], [0.95, -0.08, 0.22], pale, { r: 0, parent: g });
    for (const x of [-0.85, 0.85]) K.box([x - 0.06, 0, 0.1], [x + 0.06, 1.0, 1.5], brown, { r: 0.015, parent: g }); }

  K.cyl([CX, CY, 1.1], RW, 2.2, K.mat(W1, 0.9, { map: wallTex, side: DS }), { open: true, seg: 256 });
  { const [sx, sy] = onRing(RW - 0.04, 90); K.card([sx, sy, 1.75], 1.8, 0.45, sign, { rough: 0.85 }); }

  const prof = [[RW, 2.2]];
  for (let i = 0; i < STEPS; i++) { const rr = RW + (i + 1) * RUN, z = 2.2 + i * RISE; prof.push([rr, z], [rr, z + RISE]); }
  prof.push([RA, ZT]);
  K.lathe([CX, CY, 0], prof, K.mat(W1, 0.9, { map: tiers, side: DS }), { seg: 192 });
  K.lathe([CX, CY, 0], [[RA - 0.05, ZT], [RA + 2.8, ZT]], brown, { seg: 192 });
  K.lathe([CX, CY, 0], ring(RW + 0.08, 2.9, 0.06, 0.06), railM, { seg: 192 });

  const bay = new THREE.Shape(); bay.moveTo(-S / 2 - 0.03, 0); bay.lineTo(S / 2 + 0.03, 0); bay.lineTo(S / 2 + 0.03, HA); bay.lineTo(-S / 2 - 0.03, HA); bay.lineTo(-S / 2 - 0.03, 0);
  for (const cx of [-S / 4, S / 4]) { const p = new THREE.Path(); p.moveTo(cx - AW, SILL); p.lineTo(cx + AW, SILL); p.lineTo(cx + AW, SPRING); p.absarc(cx, SPRING, AW, 0, Math.PI, false); p.lineTo(cx - AW, SILL); bay.holes.push(p); }
  const bayGeo = extrude(bay, 0.5, { bevel: 0.02, curve: 16 }), bayM = mat(archTex, 0.85);
  const stone = K.mat([0.91, 0.86, 0.77], 0.8);
  for (let i = 0; i < NA; i++) { const deg = i * 360 / NA, [x, y] = onRing(RA, deg), g = K.group([x, y, ZT], deg - 90);
    const o = new THREE.Mesh(bayGeo, bayM); o.position.copy(c.B(0, 0.5, 0)); K.add(o, g);
    for (const cx of [0, S / 2]) { K.cyl([cx, -0.2, (SILL + SPRING) / 2], 0.13, SPRING - SILL, stone, { seg: 12, parent: g });
      K.box([cx - 0.22, -0.42, SPRING - 0.14], [cx + 0.22, 0.02, SPRING], stone, { r: 0.02, parent: g });
      K.box([cx - 0.2, -0.4, SILL], [cx + 0.2, 0.02, SILL + 0.12], stone, { r: 0.02, parent: g }); }
    if (i % 8 === 4) { K.cyl([0, 0.25, HA + 1.0], 0.035, 2.0, iron, { seg: 8, parent: g }); K.card([0.43, 0.22, HA + 1.65], 0.8, 0.5, flag, { parent: g, rough: 0.9 }); } }
  K.cyl([CX, CY, ZT + HA / 2], RA + 2.75, HA, K.mat(W1, 0.95, { map: backTex, side: DS }), { open: true, seg: 192 });
  K.lathe([CX, CY, 0], [[RA - 0.1, ZT + HA - 0.05], [RA + 2.8, ZT + HA - 0.05]], brown, { seg: 192 });
  K.lathe([CX, CY, 0], [[RA - 0.55, ZT + HA - 0.15], [RA - 0.2, ZT + HA - 0.15], [RA - 0.2, ZT + HA + 0.1], [RA - 0.55, ZT + HA + 0.1], [RA - 0.55, ZT + HA - 0.15]], pale, { seg: 192 });
  K.lathe([CX, CY, 0], [[RA - 0.5, ZT + HA + 0.05], [RA + 3.5, ZT + HA + 1.35]], K.mat(W1, 0.75, { map: tiles, side: DS }), { seg: 192 });

  const [l1, l2, f1, f2] = c.place.practicals;
  for (const [x, y, z] of [l1, l2]) { K.cyl([x, y, (2.2 + z - 0.1) / 2], 0.03, z - 0.1 - 2.2, iron, { seg: 8 }); K.cyl([x, y, z - 0.12], 0.1, 0.05, iron, { seg: 8 });
    c.practical('bulb', [x, y, z], [1.0, 0.8, 0.5]); }
  for (const [x, y, z] of [f1, f2]) { K.cyl([x, y + 0.3, (ZT + HA + z) / 2], 0.06, z - ZT - HA, iron, { seg: 10 });
    K.box([x - 0.4, y - 0.05, z - 0.3], [x + 0.4, y + 0.35, z + 0.3], iron, { r: 0.03 });
    c.practical('bulb', [x, y - 0.1, z], [1.0, 0.93, 0.78]); }
  { const [x, y, z] = c.place.lightAt; K.cyl([x, y + 0.08, (2.2 + z) / 2], 0.025, z - 2.2, iron, { seg: 8 }); K.cyl([x, y, z + 0.14], 0.13, 0.08, iron, { r2: 0.04, seg: 8 }); K.cyl([x, y, z - 0.12], 0.1, 0.04, iron, { seg: 8 }); }

  K.skyDome({ zenith: '#3d74c4', mid: '#78a4d6', horizon: '#e4ebe8', clouds: 8, seed: 31, r: 300 });
}
