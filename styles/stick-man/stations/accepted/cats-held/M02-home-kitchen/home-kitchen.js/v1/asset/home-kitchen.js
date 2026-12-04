export const PLACE = {"name":"home kitchen","words":["home kitchen","kitchen"],"time":"day","era":"present day, early morning","dark":true,"practicals":[[3.3,1.62,1.95],[7.45,3.05,2.12]],"lightAt":[-0.9,3.05,2.12],"srcR":0.2,"about":"a small home kitchen on an early present-day morning: cream plaster walls, sage cabinets under a tiled counter with a metro-tile splash, a sink under a garden pane, a steel stove, a cream fridge covered in notes and magnets, a curtained doorway, and a wooden table with two chairs under sage pendant lamps"};
// A small home kitchen by morning (the reference: a lived-in family kitchen, white fridge with magnets, a curtained door, dark
// wood floor). The lead walks the floor in front of the wooden table (x 0 to 8 at y -0.6); the counter run fills the back wall
// (y 4): open shelves, the sink under the garden pane, a toaster, the stove under its hood, the fridge, then a shelf, a clock
// and a plant. The table stands behind the lead's line, a pendant over it and one over the counter (the practicals); a third,
// unlit, over the left counter is where a light promise turns one on. Every map is painted on a kit canvas.
import { planks, brushwork } from '/styles/stick-man/kit/props/craft/textures.js';

const H = 2.65, WY = 4.0, CY = 3.34;
const SAGE = [0.31, 0.478, 0.42], CREAM = [0.91, 0.851, 0.71], WOOD = [0.541, 0.353, 0.235], PAPER = [0.949, 0.941, 0.902];
const INKC = a => `rgba(66,38,42,${a})`;
const rgb = (a, k = 1) => `rgb(${a.map(v => Math.round(255 * Math.min(1, Math.max(0, v * k)))).join(',')})`;

export async function make(c) {
  const { THREE, K, r, tex, SURF } = c;
  await c.loadP(['kitchen-home/kettle', 'kitchen-home/sauce-pan', 'kitchen-home/chair', 'kitchen-home/radio', 'office/houseplant']);
  const W1 = [1, 1, 1];
  const mat = (map, rough = 0.85, o = {}) => K.mat(W1, rough, { map, ...o });
  const withN = (m, P, rep) => { if (rep) { P.normal.wrapS = P.normal.wrapT = THREE.RepeatWrapping; P.normal.repeat.set(...rep); } m.normalMap = P.normal; return m; };
  const vary = (a, k = 0.06) => { const l = 1 - k + 2 * k * r(); return a.map(v => v * l); };

  // ---------------------------------------------------------------- painted maps
  const doorTex = (base, m = 30, w0 = 256, h0 = 384) => tex(w0, h0, (g, w, h) => {
    g.fillStyle = rgb(base, 0.94); g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(m, m, w - m, h - m); gr.addColorStop(0, rgb(base, 1.12)); gr.addColorStop(1, rgb(base, 0.9)); g.fillStyle = gr; g.fillRect(m, m, w - 2 * m, h - 2 * m);
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,248,230,0.35)'; g.beginPath(); g.moveTo(m, h - m); g.lineTo(m, m); g.lineTo(w - m, m); g.stroke();
    g.strokeStyle = 'rgba(40,24,26,0.3)'; g.beginPath(); g.moveTo(w - m, m); g.lineTo(w - m, h - m); g.lineTo(m, h - m); g.stroke();
    g.strokeStyle = INKC(0.7); g.lineWidth = 3; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.strokeRect(2, 2, w - 4, h - 4);
    brushwork(g, w, h, r, { blobs: 10, strokes: 40, a: 0.06 });
  });
  const splashTex = rep => tex(512, 256, (g, w, h) => {
    g.fillStyle = 'rgb(203,191,159)'; g.fillRect(0, 0, w, h);
    const tw = w / 4, th = h / 4;
    for (let j = 0; j < 4; j++) for (let i = -1; i < 5; i++) { const x = i * tw + (j % 2) * tw / 2, y = j * th, t = vary(PAPER, 0.03);
      const gr = g.createLinearGradient(0, y, 0, y + th); gr.addColorStop(0, rgb(t, 1.02)); gr.addColorStop(1, rgb(t, 0.93)); g.fillStyle = gr;
      g.beginPath(); g.roundRect(x + 3, y + 3, tw - 6, th - 6, 8); g.fill();
      g.strokeStyle = 'rgba(255,255,250,0.55)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x + 10, y + 8); g.lineTo(x + tw - 14, y + 8); g.stroke();
      g.strokeStyle = INKC(0.25); g.lineWidth = 1.5; g.beginPath(); g.roundRect(x + 3, y + 3, tw - 6, th - 6, 8); g.stroke(); }
    brushwork(g, w, h, r, { blobs: 8, strokes: 20, a: 0.04 });
  }, { repeat: rep });
  const topTex = rep => tex(512, 512, (g, w, h) => {
    g.fillStyle = 'rgb(183,162,127)'; g.fillRect(0, 0, w, h); const s = w / 4;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const t = vary(PAPER, 0.04), x = i * s, y = j * s;
      g.fillStyle = rgb(t, 0.97); g.fillRect(x + 4, y + 4, s - 8, s - 8);
      g.fillStyle = 'rgba(255,255,250,0.22)'; g.beginPath(); g.moveTo(x + 10, y + s - 30); g.lineTo(x + s - 30, y + 10); g.lineTo(x + s - 16, y + 10); g.lineTo(x + 10, y + s - 16); g.fill();
      g.strokeStyle = INKC(0.2); g.lineWidth = 1.5; g.strokeRect(x + 4, y + 4, s - 8, s - 8); }
    brushwork(g, w, h, r, { blobs: 10, strokes: 30, a: 0.04 });
  }, { repeat: rep });
  const viewTex = tex(512, 384, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.75); sky.addColorStop(0, '#9cc0dc'); sky.addColorStop(0.55, '#d9e2df'); sky.addColorStop(1, '#f6e2bd'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const sun = g.createRadialGradient(w * 0.22, h * 0.3, 4, w * 0.22, h * 0.3, 140); sun.addColorStop(0, 'rgba(255,246,214,0.95)'); sun.addColorStop(0.3, 'rgba(255,232,184,0.5)'); sun.addColorStop(1, 'rgba(255,232,184,0)'); g.fillStyle = sun; g.fillRect(0, 0, w, h);
    // the neighbour's house across the garden: a warm wall, a red roof, two panes catching the sun
    g.fillStyle = 'rgb(214,186,150)'; g.fillRect(w * 0.55, h * 0.42, w * 0.4, h * 0.34);
    g.fillStyle = 'rgb(160,86,66)'; g.beginPath(); g.moveTo(w * 0.52, h * 0.44); g.lineTo(w * 0.75, h * 0.24); g.lineTo(w * 0.98, h * 0.44); g.fill();
    g.fillStyle = 'rgb(236,226,196)'; for (const x of [0.62, 0.8]) g.fillRect(w * x, h * 0.5, w * 0.08, h * 0.1);
    g.strokeStyle = INKC(0.4); g.lineWidth = 2; g.strokeRect(w * 0.55, h * 0.42, w * 0.4, h * 0.34);
    // a tree on the left, a hedge, the garden fence
    for (let i = 0; i < 26; i++) { g.fillStyle = r() < 0.5 ? 'rgb(111,154,90)' : 'rgb(93,138,79)'; g.beginPath(); g.arc(w * (0.04 + 0.3 * r()), h * (0.22 + 0.4 * r()), 26 + 30 * r(), 0, 7); g.fill(); }
    g.fillStyle = 'rgb(116,86,62)'; g.fillRect(w * 0.17, h * 0.55, 14, h * 0.25);
    for (let i = 0; i < 30; i++) { g.fillStyle = r() < 0.5 ? 'rgb(124,166,96)' : 'rgb(98,140,80)'; g.beginPath(); g.arc(w * r(), h * 0.74, 20 + 18 * r(), 0, 7); g.fill(); }
    for (let x = 0; x < w; x += 28) { g.fillStyle = rgb(vary([0.86, 0.76, 0.6], 0.05)); g.fillRect(x + 2, h * 0.78, 24, h * 0.22); g.strokeStyle = INKC(0.35); g.lineWidth = 1.5; g.strokeRect(x + 2, h * 0.78, 24, h * 0.22); }
    brushwork(g, w, h, r, { blobs: 14, strokes: 40, a: 0.05 });
  });
  const ovenTex = tex(256, 270, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgb(196,198,194)'); gr.addColorStop(1, 'rgb(152,154,152)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const q = g.createLinearGradient(0, 40, 0, 170); q.addColorStop(0, 'rgb(74,58,62)'); q.addColorStop(1, 'rgb(52,40,44)'); g.fillStyle = q; g.beginPath(); g.roundRect(30, 44, w - 60, 120, 10); g.fill();
    g.strokeStyle = 'rgba(255,250,240,0.3)'; g.lineWidth = 10; g.beginPath(); g.moveTo(60, 150); g.lineTo(120, 56); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(90, 156); g.lineTo(146, 64); g.stroke();
    g.strokeStyle = INKC(0.7); g.lineWidth = 3; g.beginPath(); g.roundRect(30, 44, w - 60, 120, 10); g.stroke(); g.strokeRect(2, 2, w - 4, h - 4);
    g.beginPath(); g.moveTo(6, 212); g.lineTo(w - 6, 212); g.stroke();
    brushwork(g, w, h, r, { blobs: 8, strokes: 30, a: 0.05 });
  });
  const fridgeTex = (h0, n) => tex(256, h0, (g, w, h) => {
    g.fillStyle = 'rgb(236,231,216)'; g.fillRect(0, 0, w, h);
    const papers = ['rgb(240,217,122)', 'rgb(239,233,220)', 'rgb(226,236,226)', 'rgb(246,226,206)'];
    for (let i = 0; i < n; i++) { const pw = 50 + 50 * r(), ph = 60 + 60 * r(), x = 14 + (w - pw - 28) * r(), y = 14 + (h - ph - 28) * r();
      g.save(); g.translate(x + pw / 2, y + ph / 2); g.rotate((r() - 0.5) * 0.25);
      g.fillStyle = papers[i % 4]; g.fillRect(-pw / 2, -ph / 2, pw, ph); g.strokeStyle = INKC(0.45); g.lineWidth = 1.5; g.strokeRect(-pw / 2, -ph / 2, pw, ph);
      g.strokeStyle = 'rgba(90,70,70,0.45)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { const ly = -ph / 2 + 14 + k * 12; if (ly < ph / 2 - 6) { g.beginPath(); g.moveTo(-pw / 2 + 8, ly); g.lineTo(-pw / 2 + 8 + (pw - 16) * (0.5 + 0.5 * r()), ly); g.stroke(); } }
      if (i % 3 === 1) { g.fillStyle = 'rgb(240,180,60)'; g.beginPath(); g.arc(pw * 0.2, ph * 0.18, 9, 0, 7); g.fill(); g.strokeStyle = 'rgb(86,140,96)'; g.lineWidth = 3; g.beginPath(); g.moveTo(-pw / 2 + 6, ph / 2 - 10); g.quadraticCurveTo(0, ph / 2 - 26, pw / 2 - 6, ph / 2 - 10); g.stroke(); }
      g.restore();
      const mc = ['rgb(198,70,58)', 'rgb(70,120,170)', 'rgb(232,180,60)', 'rgb(79,122,107)'][i % 4]; g.fillStyle = mc; g.beginPath(); g.arc(x + pw / 2, y + 6, 7, 0, 7); g.fill(); g.strokeStyle = INKC(0.6); g.lineWidth = 1.5; g.stroke(); }
    for (let i = 0; i < n + 3; i++) { g.fillStyle = ['rgb(198,70,58)', 'rgb(70,120,170)', 'rgb(232,180,60)', 'rgb(110,160,90)'][i % 4]; g.beginPath(); g.arc(w * r(), h * r(), 5 + 4 * r(), 0, 7); g.fill(); g.strokeStyle = INKC(0.5); g.lineWidth = 1.2; g.stroke(); }
    g.strokeStyle = INKC(0.5); g.lineWidth = 3; g.strokeRect(1, 1, w - 2, h - 2);
    brushwork(g, w, h, r, { blobs: 8, strokes: 20, a: 0.04 });
  });
  const curtainTex = tex(256, 512, (g, w, h) => {
    const folds = 6;
    for (let x = 0; x < w; x++) { const s = 0.5 + 0.5 * Math.sin(x / w * folds * Math.PI * 2), k = 0.82 + 0.2 * s; g.fillStyle = rgb([0.86, 0.85, 0.8], k); g.fillRect(x, 0, 1, h); }
    g.fillStyle = 'rgb(142,42,38)'; g.fillRect(0, 0, 20, h); g.fillRect(0, 0, w, 14);
    g.strokeStyle = INKC(0.3); g.lineWidth = 2; for (let k = 0; k < folds; k++) { const x = (k + 0.75) / folds * w; g.beginPath(); g.moveTo(x, 14); g.lineTo(x + 3, h); g.stroke(); }
    brushwork(g, w, h, r, { blobs: 10, strokes: 50, a: 0.05, len: 60 });
  });
  const rugTex = tex(512, 340, (g, w, h) => {
    const bands = [SAGE, CREAM, WOOD, CREAM, SAGE, CREAM, WOOD, CREAM, SAGE]; const bh = (h - 0) / bands.length;
    bands.forEach((b, i) => { g.fillStyle = rgb(b, i % 2 ? 1 : 1.05); g.fillRect(36, i * bh, w - 72, bh); });
    for (let i = 0; i < 2600; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,248,230,0.12)' : 'rgba(60,36,30,0.12)'; g.fillRect(36 + (w - 72) * r(), h * r(), 6, 2); }
    g.strokeStyle = 'rgb(220,206,176)'; g.lineWidth = 3; for (let y = 6; y < h; y += 10) for (const [a, b] of [[4, 36], [w - 36, w - 4]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y + 2); g.stroke(); }
    g.strokeStyle = INKC(0.5); g.lineWidth = 3; g.strokeRect(36, 2, w - 72, h - 4);
  });
  const calTex = tex(160, 240, (g, w, h) => {
    g.fillStyle = rgb(PAPER, 0.98); g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgb(160,200,220)'; g.fillRect(10, 12, w - 20, 90); g.fillStyle = rgb(SAGE, 1.2); g.beginPath(); g.moveTo(10, 102); g.quadraticCurveTo(70, 40, w - 10, 80); g.lineTo(w - 10, 102); g.fill();
    g.strokeStyle = INKC(0.35); g.lineWidth = 1; for (let i = 0; i <= 7; i++) { g.beginPath(); g.moveTo(10 + i * (w - 20) / 7, 118); g.lineTo(10 + i * (w - 20) / 7, h - 12); g.stroke(); }
    for (let j = 0; j <= 5; j++) { g.beginPath(); g.moveTo(10, 118 + j * (h - 130) / 5); g.lineTo(w - 10, 118 + j * (h - 130) / 5); g.stroke(); }
    g.strokeStyle = 'rgb(190,60,50)'; g.lineWidth = 2.5; g.beginPath(); g.arc(10 + 4.5 * (w - 20) / 7, 118 + 2.5 * (h - 130) / 5, 9, 0, 7); g.stroke();
    g.strokeStyle = INKC(0.6); g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  });

  // ---------------------------------------------------------------- materials
  const wallM = mat(SURF.plaster(CREAM, 7), 0.92, { repeat: [6, 1] }), ceilM = K.mat([0.88, 0.83, 0.72], 0.95);
  const FP = planks({ base: [0.5, 0.31, 0.2], n: 4, seed: 41 }), floorM = withN(mat(FP.map, 0.7, { repeat: [32, 7] }), FP, [32, 7]);
  const TP = planks({ base: [0.62, 0.42, 0.27], n: 4, seed: 12 }), tableTop = withN(mat(TP.map, 0.6, { repeat: [2, 1] }), TP, [2, 1]);
  const woodM = K.mat(WOOD, 0.6), woodDark = K.mat(WOOD.map(v => v * 0.8), 0.65), trimM = K.mat([0.48, 0.3, 0.2], 0.6);
  const sageBody = K.mat(SAGE, 0.7), creamBody = K.mat([0.93, 0.9, 0.82], 0.7), plinthM = K.mat(SAGE.map(v => v * 0.6), 0.8);
  const brass = K.mat([0.86, 0.66, 0.32], 0.35, { metal: 0.7 }), steel = K.mat([0.74, 0.75, 0.74], 0.38, { metal: 0.55 }), steelDark = K.mat([0.5, 0.52, 0.53], 0.4, { metal: 0.5 });
  const hobM = K.mat([0.22, 0.17, 0.19], 0.45), ironM = K.mat([0.3, 0.24, 0.26], 0.5, { metal: 0.3 });
  const ceramic = K.mat([0.94, 0.9, 0.8], 0.35), sageCeramic = K.mat(SAGE.map(v => v * 1.1), 0.35);
  const doorSage = doorTex(SAGE), drawerSage = doorTex(SAGE, 14, 384, 96), doorCream = doorTex([0.93, 0.9, 0.82]);

  // ---------------------------------------------------------------- the room: plank floor, cream walls, the back wall cut for the garden pane
  K.box([-7.3, -12, -0.2], [13.3, 4.3, 0], floorM, { r: 0, cast: false });
  K.box([-7.3, -12, H], [13.3, 4.3, H + 0.15], ceilM, { r: 0, cast: false });
  K.box([-7.3, -12, 0], [-7.0, WY, H], wallM, { r: 0 }); K.box([13.0, -12, 0], [13.3, WY, H], wallM, { r: 0 });
  const PX0 = 1.25, PX1 = 3.35, PZ0 = 1.13, PZ1 = 2.28;
  K.box([-7.3, WY, 0], [PX0, WY + 0.25, H], wallM, { r: 0 }); K.box([PX1, WY, 0], [13.3, WY + 0.25, H], wallM, { r: 0 });
  K.box([PX0, WY, 0], [PX1, WY + 0.25, PZ0], wallM, { r: 0 }); K.box([PX0, WY, PZ1], [PX1, WY + 0.25, H], wallM, { r: 0 });
  c.windowY(K, { cx: 2.3, y: WY, z0: 1.18, w: 2.0, h: 1.05, frame: K.mat([0.95, 0.93, 0.86], 0.6), view: viewTex, viewK: 1.15, mull: [2, 2] });
  for (const [a, b] of [[-7.0, -6.42], [-4.98, -4.3], [9.95, 13.0]]) K.box([a, WY - 0.025, 0], [b, WY, 0.11], trimM, { r: 0.004 });
  K.box([-7.0, WY - 0.03, H - 0.08], [13.0, WY, H], trimM, { r: 0.004 });

  // ---------------------------------------------------------------- the curtained doorway on the left (a pale curtain with a red edge, hung in folds)
  K.box([-6.42, 3.9, 0], [-6.3, 4.02, 2.12], trimM); K.box([-5.1, 3.9, 0], [-4.98, 4.02, 2.12], trimM); K.box([-6.42, 3.9, 2.12], [-4.98, 4.02, 2.22], trimM);
  { const cg = new THREE.PlaneGeometry(1.22, 2.06, 72, 1), p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, 0.045 * Math.sin((x + 0.61) / 1.22 * Math.PI * 12)); }
    cg.computeVertexNormals();
    const cm = new THREE.Mesh(cg, mat(curtainTex, 0.9, { side: THREE.DoubleSide })); cm.position.copy(c.B(-5.7, 3.86, 1.05)); K.add(cm); }
  K.cyl([-5.7, 3.84, 2.09], 0.015, 1.42, brass, { axis: 'x', seg: 10 });
  // a cream bin with a red rim by the doorway
  K.box([-4.93, 3.5, 0], [-4.55, 3.86, 0.6], K.mat([0.9, 0.88, 0.82], 0.5), { r: 0.03 }); K.box([-4.95, 3.48, 0.58], [-4.53, 3.88, 0.63], K.mat([0.72, 0.26, 0.22], 0.5), { r: 0.015 });

  // ---------------------------------------------------------------- the counter: sage base cabinets, a tiled top with a wooden edge, the splash behind
  const baseRun = (a, b) => {
    K.box([a, CY + 0.02, 0.1], [b, WY, 0.88], sageBody, { r: 0.01 });
    K.box([a + 0.02, CY + 0.08, 0], [b - 0.02, WY, 0.1], plinthM, { r: 0 });
    const n = Math.max(1, Math.round((b - a) / 0.55)), dw = (b - a) / n;
    for (let i = 0; i < n; i++) { const cx = a + i * dw + dw / 2;
      K.card([cx, CY + 0.012, 0.44], dw - 0.03, 0.64, doorSage, { rough: 0.7 }); K.card([cx, CY + 0.012, 0.81], dw - 0.03, 0.12, drawerSage, { rough: 0.7 });
      K.sphere([cx + (i % 2 ? -1 : 1) * (dw / 2 - 0.07), CY - 0.006, 0.68], 0.018, brass, { seg: 12 }); K.sphere([cx, CY - 0.006, 0.81], 0.016, brass, { seg: 12 }); }
    K.box([a - 0.02, CY - 0.04, 0.88], [b + 0.02, WY, 0.925], mat(topTex([(b - a) / 0.6, 0.7 / 0.6]), 0.4), { r: 0.004 });
    K.box([a - 0.03, CY - 0.07, 0.86], [b + 0.03, CY - 0.03, 0.935], woodM, { r: 0.008 });
  };
  baseRun(-4.3, 5.2); baseRun(6.06, 8.95);
  for (const [a, b, z0, z1] of [[-4.3, PX0, 0.925, 1.5], [PX1, 8.95, 0.925, 1.5], [PX0, PX1, 0.925, 1.09]])
    K.box([a, WY - 0.02, z0], [b, WY, z1], mat(splashTex([(b - a) / 0.6, (z1 - z0) / 0.3]), 0.35), { r: 0 });
  for (const [a, b] of [[-4.3, PX0], [PX1, 8.95]]) K.box([a, WY - 0.03, 1.46], [b, WY, 1.5], K.mat(SAGE.map(v => v * 1.05), 0.35), { r: 0.004 });

  // ---------------------------------------------------------------- wall cabinets (cream), open shelves on the left, the hood over the stove
  const wallRun = (a, b) => {
    K.box([a, 3.66, 1.5], [b, WY, 2.3], creamBody, { r: 0.01 });
    const n = Math.max(1, Math.round((b - a) / 0.5)), dw = (b - a) / n;
    for (let i = 0; i < n; i++) { const cx = a + i * dw + dw / 2; K.card([cx, 3.652, 1.9], dw - 0.03, 0.76, doorCream, { rough: 0.7 }); K.sphere([cx + (i % 2 ? -1 : 1) * (dw / 2 - 0.06), 3.635, 1.58], 0.016, brass, { seg: 12 }); }
    K.box([a - 0.02, 3.62, 2.3], [b + 0.02, WY, 2.36], trimM, { r: 0.006 });
  };
  wallRun(-2.6, 1.12); wallRun(3.48, 8.95);
  K.box([5.15, 3.5, 1.38], [6.11, WY, 1.5], steel, { r: 0.012 });
  for (const z of [1.42, 1.84]) { K.box([-4.3, 3.74, z], [-2.75, WY, z + 0.035], woodM, { r: 0.006 }); for (const x of [-4.15, -2.9]) K.box([x - 0.015, 3.8, z - 0.12], [x + 0.015, WY, z], ironM, { r: 0.004 }); }
  const SPICE = [[0.7, 0.36, 0.2], [0.8, 0.6, 0.24], [0.48, 0.56, 0.3], [0.62, 0.22, 0.18], [0.86, 0.78, 0.6]];
  for (let i = 0; i < 9; i++) { const x = -4.2 + i * 0.16; K.cyl([x, 3.87, 1.455 + 0.06], 0.045, 0.12, K.mat(SPICE[i % 5], 0.5)); K.cyl([x, 3.87, 1.455 + 0.135], 0.047, 0.03, i % 2 ? brass : K.mat([0.72, 0.26, 0.22], 0.5)); }
  for (let i = 0; i < 3; i++) K.lathe([-3.9, 3.87, 1.875 + i * 0.05], [[0, 0], [0.07, 0], [0.12, 0.05], [0.115, 0.055], [0.065, 0.008], [0, 0.008]], i === 1 ? sageCeramic : ceramic, { seg: 24 });
  K.lathe([-3.25, 3.87, 1.875], [[0, 0], [0.06, 0], [0.07, 0.1], [0.055, 0.19], [0.065, 0.22], [0, 0.22]], K.mat([0.72, 0.42, 0.3], 0.5), { seg: 20 });

  // ---------------------------------------------------------------- the sink under the pane, a tap, a dish rack, herbs on the sill
  K.box([1.72, 3.45, 0.925], [2.88, 3.93, 0.945], steel, { r: 0.01 }); K.box([1.79, 3.5, 0.93], [2.81, 3.88, 0.948], steelDark, { r: 0.006 });
  K.cyl([2.3, 3.66, 1.07], 0.016, 0.25, steel, { seg: 12 }); K.cyl([2.3, 3.58, 1.19], 0.013, 0.16, steel, { axis: 'y', seg: 12 }); K.cyl([2.3, 3.51, 1.16], 0.012, 0.06, steel, { seg: 12 });
  K.box([2.96, 3.6, 0.925], [3.3, 3.9, 0.95], K.mat([0.86, 0.84, 0.8], 0.5), { r: 0.006 });
  for (let i = 0; i < 4; i++) K.cyl([3.02 + i * 0.075, 3.75, 1.06], 0.11, 0.014, i === 2 ? sageCeramic : ceramic, { axis: 'x', seg: 24 });
  for (const x of [1.6, 3.0]) { K.lathe([x, 3.81, 1.13], [[0, 0], [0.04, 0], [0.05, 0.11], [0.055, 0.12], [0, 0.12]], K.mat([0.76, 0.42, 0.28], 0.7), { seg: 16 });
    for (let k = 0; k < 6; k++) K.sphere([x + (r() - 0.5) * 0.1, 3.81 + (r() - 0.5) * 0.05, 1.28 + 0.06 * r()], 0.04 + 0.02 * r(), K.mat(vary([0.4, 0.6, 0.32], 0.12), 0.8), { seg: 10 }); }

  // ---------------------------------------------------------------- counter things: a chopping board with bread, a utensil crock, a red toaster, bottles, paper towels
  K.box([-0.45, 3.55, 0.925], [0.05, 3.85, 0.948], K.mat([0.78, 0.6, 0.4], 0.6), { r: 0.008 }); K.sphere([-0.2, 3.7, 0.99], 0.1, K.mat([0.82, 0.58, 0.3], 0.7), { sx: 1.6, sy: 0.9, sz: 0.65, seg: 16 });
  K.lathe([-1.6, 3.82, 0.925], [[0, 0], [0.07, 0], [0.075, 0.18], [0.08, 0.19], [0, 0.19]], sageCeramic, { seg: 20 });
  for (const [dx, dy, h] of [[-0.02, 0, 0.34], [0.025, 0.02, 0.3], [0, -0.025, 0.37]]) { K.cyl([-1.6 + dx, 3.82 + dy, 0.925 + h / 2], 0.008, h, woodM, { seg: 6 }); K.sphere([-1.6 + dx, 3.82 + dy, 0.925 + h], 0.025, woodM, { sz: 1.4, seg: 10 }); }
  K.box([4.12, 3.62, 0.925], [4.5, 3.86, 1.13], K.mat([0.72, 0.24, 0.2], 0.4, { metal: 0.15 }), { r: 0.04 });
  for (const y of [3.69, 3.78]) K.box([4.18, y, 1.125], [4.44, y + 0.025, 1.133], hobM, { r: 0.004 });
  K.box([4.48, 3.7, 1.04], [4.52, 3.76, 1.06], ironM, { r: 0.004 });
  for (const [x, cc, h] of [[7.85, [0.52, 0.62, 0.3], 0.28], [7.97, [0.72, 0.5, 0.22], 0.24]]) { K.cyl([x, 3.82, 0.925 + h / 2], 0.035, h, K.mat(cc, 0.35)); K.cyl([x, 3.82, 0.925 + h + 0.03], 0.014, 0.06, K.mat(cc, 0.35)); }
  K.cyl([8.55, 3.85, 0.925 + 0.14], 0.065, 0.26, K.mat([0.95, 0.93, 0.88], 0.8), { axis: 'x' }); for (const x of [8.4, 8.7]) K.box([x - 0.01, 3.83, 0.925], [x + 0.01, 3.9, 1.12], woodM, { r: 0.003 });

  // ---------------------------------------------------------------- the stove: steel body, a plum-grey hob with four rings, an oven door, a kettle and a pan on it
  K.box([5.2, 3.36, 0], [6.06, WY, 0.9], steel, { r: 0.01 });
  K.box([5.2, 3.36, 0.9], [6.06, WY, 0.93], hobM, { r: 0.006 });
  K.box([5.2, 3.88, 0.93], [6.06, WY, 1.08], steel, { r: 0.008 });
  for (let i = 0; i < 4; i++) K.sphere([5.32 + i * 0.205, 3.875, 1.0], 0.022, hobM, { sy: 0.6, seg: 12 });
  for (const x of [5.42, 5.84]) for (const y of [3.52, 3.76]) { K.torus([x, y, 0.935], 0.08, 0.012, ironM, { seg: 24 }); K.cyl([x, y, 0.936], 0.035, 0.008, ironM, { seg: 16 }); }
  K.card([5.63, 3.355, 0.46], 0.8, 0.84, ovenTex, { rough: 0.45 });
  K.cyl([5.63, 3.315, 0.8], 0.013, 0.66, steel, { axis: 'x', seg: 10 }); for (const x of [5.33, 5.93]) K.box([x - 0.01, 3.315, 0.79], [x + 0.01, 3.355, 0.81], steel, { r: 0.003 });
  c.put('kitchen-home/kettle', [5.42, 3.52, 0.95], 20); c.put('kitchen-home/sauce-pan', [5.84, 3.76, 0.95], 0);

  // ---------------------------------------------------------------- the fridge: cream, a freezer door on top, notes and magnets, cereal boxes on top
  K.box([9.05, 3.32, 0], [9.9, 3.98, 1.78], K.mat([0.93, 0.91, 0.85], 0.42), { r: 0.05 });
  K.box([9.07, 3.31, 1.2], [9.88, 3.33, 1.215], K.mat([0.62, 0.6, 0.56], 0.5), { r: 0 });
  K.card([9.47, 3.312, 1.49], 0.76, 0.5, fridgeTex(170, 2), { rough: 0.45 }); K.card([9.47, 3.312, 0.62], 0.76, 1.1, fridgeTex(368, 6), { rough: 0.45 });
  const handleM = K.mat([0.84, 0.82, 0.76], 0.4);
  K.box([9.79, 3.27, 1.26], [9.83, 3.31, 1.6], handleM, { r: 0.012 }); K.box([9.79, 3.27, 0.72], [9.83, 3.31, 1.14], handleM, { r: 0.012 });
  for (const [x0, x1, h, cc] of [[9.1, 9.32, 0.3, [0.3, 0.42, 0.62]], [9.36, 9.56, 0.26, [0.86, 0.62, 0.22]], [9.6, 9.84, 0.22, [0.7, 0.26, 0.2]]]) {
    K.box([x0, 3.5, 1.78], [x1, 3.7, 1.78 + h], K.mat(cc, 0.75), { r: 0.006 }); K.card([(x0 + x1) / 2, 3.497, 1.78 + h * 0.55], (x1 - x0) * 0.7, h * 0.4, calTex, { rough: 0.8 }); }

  // ---------------------------------------------------------------- the right wall: a shelf with a radio and a plant, a calendar, a picture, a clock, a tall plant
  K.box([10.4, 3.78, 1.35], [12.2, WY, 1.385], woodM, { r: 0.006 }); for (const x of [10.55, 12.05]) K.box([x - 0.015, 3.82, 1.23], [x + 0.015, WY, 1.35], ironM, { r: 0.004 });
  c.put('kitchen-home/radio', [10.85, 3.89, 1.385], 0);
  K.lathe([11.75, 3.89, 1.385], [[0, 0], [0.07, 0], [0.09, 0.15], [0.095, 0.16], [0, 0.16]], sageCeramic, { seg: 18 });
  for (let k = 0; k < 8; k++) K.sphere([11.75 + (r() - 0.5) * 0.22, 3.89 + (r() - 0.5) * 0.1, 1.6 + 0.12 * r()], 0.05 + 0.03 * r(), K.mat(vary([0.38, 0.58, 0.32], 0.12), 0.8), { seg: 10 });
  K.card([10.5, WY - 0.006, 1.9], 0.32, 0.48, calTex, { rough: 0.8 });
  c.piece('frame', [11.4, WY - 0.18, 1.85], 0, { w: 0.6, h: 0.44, seed: 3 });
  c.piece('clock', [12.35, WY - 0.18, 2.05], 0);
  c.put('office/houseplant', [12.4, 3.5, 0], 0, { scale: 1.3 });

  // ---------------------------------------------------------------- the wooden table on a striped rug, two chairs, breakfast on it
  K.card([3.3, 1.62, 0.004], 2.5, 1.7, rugTex, { rotX: -90, rough: 0.95 });
  K.box([2.55, 1.2, 0.72], [4.05, 2.04, 0.77], tableTop, { r: 0.012 });
  K.box([2.63, 1.28, 0.62], [3.97, 1.96, 0.72], woodDark, { r: 0.008 });
  const leg = [[0, 0], [0.03, 0], [0.032, 0.04], [0.022, 0.14], [0.026, 0.3], [0.04, 0.38], [0.03, 0.44], [0.036, 0.52], [0.036, 0.62], [0, 0.62]];
  for (const x of [2.67, 3.93]) for (const y of [1.32, 1.92]) K.lathe([x, y, 0], leg, woodDark, { seg: 16 });
  c.put('kitchen-home/chair', [2.95, 2.42, 0], 0); c.put('kitchen-home/chair', [3.7, 2.42, 0], 0);
  K.lathe([3.0, 1.62, 0.77], [[0, 0], [0.06, 0], [0.07, 0.01], [0.13, 0.07], [0.14, 0.08], [0.13, 0.082], [0.06, 0.018], [0, 0.018]], sageCeramic, { seg: 28 });
  for (const [dx, dy, dz, cc] of [[0, 0, 0.83, [0.95, 0.56, 0.18]], [0.06, 0.03, 0.83, [0.93, 0.52, 0.16]], [-0.05, 0.04, 0.83, [0.76, 0.2, 0.16]], [0.01, -0.06, 0.83, [0.95, 0.58, 0.2]], [0.02, 0.01, 0.89, [0.9, 0.8, 0.3]]])
    K.sphere([3.0 + dx, 1.62 + dy, dz], 0.042, K.mat(cc, 0.55), { seg: 14 });
  for (const [x, y, m] of [[3.62, 1.42, ceramic], [3.9, 1.8, sageCeramic]]) { K.cyl([x, y, 0.77 + 0.048], 0.04, 0.095, m, { seg: 18 }); K.torus([x + 0.045, y, 0.82], 0.025, 0.007, m, { rx: 0, seg: 16 }); K.cyl([x, y, 0.77 + 0.093], 0.034, 0.004, K.mat([0.42, 0.26, 0.18], 0.3), { seg: 16 }); }
  K.lathe([3.55, 1.78, 0.77], [[0, 0], [0.09, 0], [0.12, 0.015], [0.125, 0.02], [0, 0.008]], ceramic, { seg: 24 });
  K.box([3.49, 1.73, 0.785], [3.6, 1.83, 0.8], K.mat([0.86, 0.62, 0.32], 0.8), { r: 0.006 });
  K.box([2.68, 1.76, 0.77], [2.96, 1.96, 0.785], K.mat([0.88, 0.86, 0.8], 0.85), { r: 0.003 });
  K.lathe([3.3, 1.9, 0.77], [[0, 0], [0.035, 0], [0.045, 0.06], [0.02, 0.13], [0.025, 0.15], [0, 0.15]], K.mat([0.42, 0.62, 0.56], 0.3), { seg: 16 });
  for (let k = 0; k < 3; k++) { const dx = (k - 1) * 0.04; K.cyl([3.3 + dx / 2, 1.9, 0.98], 0.004, 0.16, K.mat([0.36, 0.52, 0.28], 0.8), { seg: 5 }); K.sphere([3.3 + dx, 1.9, 1.07], 0.03, K.mat([0.96, 0.82, 0.3], 0.7), { seg: 10 }); }

  // ---------------------------------------------------------------- pendants: sage shades on cords; the practicals glow, the light promise's shade waits unlit
  const shadeM = K.mat(SAGE, 0.5, { side: THREE.DoubleSide }), cordM = K.mat([0.3, 0.24, 0.24], 0.6);
  const pendant = ([x, y, z], on) => {
    K.cyl([x, y, (z + 0.2 + H) / 2], 0.006, H - (z + 0.2), cordM, { seg: 6 });
    K.lathe([x, y, z - 0.06], [[0.2, 0], [0.19, 0.03], [0.06, 0.22], [0.04, 0.26], [0.025, 0.27]], shadeM, { seg: 28 });
    K.cyl([x, y, z + 0.22], 0.03, 0.04, brass, { seg: 12 });
    if (on) c.practical('bulb', [x, y, z], [1.0, 0.82, 0.55]); else K.sphere([x, y, z], 0.08, K.mat([0.95, 0.92, 0.84], 0.3), { seg: 16 });
  };
  for (const p of c.place.practicals) pendant(p, true);
  pendant(c.place.lightAt, false);

  // ---------------------------------------------------------------- morning light through the pane and the sky past it
  K.area([2.3, 3.8, 1.7], [2.3, 0.4, 0.7], 2.0, 1.05, [1.0, 0.9, 0.74], 6);
  K.point([2.3, 3.2, 1.9], [1.0, 0.88, 0.7], 2.5, 7);
  K.skyDome({ zenith: '#8fb3d6', mid: '#cfdde6', horizon: '#f6e4c4', clouds: 6, seed: 23, r: 300 });
}
