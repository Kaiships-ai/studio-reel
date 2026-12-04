export const PLACE = {"name":"home study","words":["home study","study"],"time":"day","era":"present day, late at night","dark":true,"practicals":[[2.88,2.4,1.12],[12.7,3.8,1.55]],"lightAt":[1.38,4.04,2.0],"srcR":0.2,"about":"a dim home study late at night: slate-blue plaster over dark wood panelling, floor-to-ceiling bookcases of leather spines behind brass lattice, a slate marble fireplace under a gilt-framed moonlit painting, a mahogany pedestal desk with brass bail handles, a leather inset, an open book and a glowing gold banker's lamp, a tufted desk chair, a night pane between navy curtains, a leather armchair under a floor lamp, a library ladder and a globe on a navy and gold rug"};
// A dim home study by night (the reference: a wood-panelled library, books behind brass lattice, a dark marble fireplace with
// a framed picture over it, a mahogany pedestal desk with brass bails and a leather chair). The lead walks the rug in front of
// the desk (x 0 to 8 at y -0.6). Back wall (y 4.2): bookcases on the left, the fireplace, a brass sconce (unlit: where a light
// promise turns one on), the long bookcase run behind the desk, the night pane between curtains, then the reading corner.
// The banker's lamp on the desk and the floor lamp by the armchair are the practicals. Every map is painted on a kit canvas.
import { planks, brushwork, velvet } from '/styles/stick-man/kit/props/craft/textures.js';

const H = 3.1, WY = 4.2, CF = WY - 0.36;
const NAVY = [0.122, 0.165, 0.227], WOOD = [0.42, 0.29, 0.184], GOLD = [0.788, 0.643, 0.361], SLATE = [0.231, 0.29, 0.369];
const LEATHER = [WOOD, [0.46, 0.17, 0.15], [0.2, 0.26, 0.36], SLATE, [0.33, 0.22, 0.14], [0.32, 0.34, 0.22], [0.58, 0.42, 0.26], [0.52, 0.36, 0.2]];
const INKC = a => `rgba(62,36,40,${a})`;
const rgb = (a, k = 1) => `rgb(${a.map(v => Math.round(255 * Math.min(1, Math.max(0, v * k)))).join(',')})`;
const rgba = (a, al, k = 1) => `rgba(${a.map(v => Math.round(255 * Math.min(1, Math.max(0, v * k)))).join(',')},${al})`;

export async function make(c) {
  const { THREE, K, r, tex, SURF } = c;
  const W1 = [1, 1, 1];
  const mat = (map, rough = 0.85, o = {}) => K.mat(W1, rough, { map, ...o });
  const withN = (m, P, rep) => { if (rep) { P.normal.wrapS = P.normal.wrapT = THREE.RepeatWrapping; P.normal.repeat.set(...rep); } m.normalMap = P.normal; return m; };
  const vary = (a, k = 0.06) => { const l = 1 - k + 2 * k * r(); return a.map(v => v * l); };
  const solid = (tone, rough = 0.6, o = {}) => K.mat(tone, rough, { ...o, key: `hs:${tone.map(v => v.toFixed(3))}:${rough}:${o.metal ?? 0}` });

  // ---------------------------------------------------------------- painted maps
  // a shelf of leather spines: each book a rounded spine with gold bands and a label, a dark gap above the row
  const spinesTex = () => tex(512, 256, (g, w, h) => {
    const back = g.createLinearGradient(0, 0, 0, h); back.addColorStop(0, 'rgb(46,32,30)'); back.addColorStop(1, 'rgb(66,46,38)'); g.fillStyle = back; g.fillRect(0, 0, w, h);
    for (let x = 2; x < w;) {
      if (r() < 0.04 && x > 30 && x < w - 60) { x += 18 + 14 * r(); continue; }
      const bw = 12 + 20 * r(), bh = h * (0.66 + 0.3 * r()), top = h - bh, t = vary(LEATHER[Math.floor(r() * LEATHER.length)], 0.1);
      const gr = g.createLinearGradient(x, 0, x + bw, 0); gr.addColorStop(0, rgb(t, 0.7)); gr.addColorStop(0.45, rgb(t, 1.18)); gr.addColorStop(1, rgb(t, 0.72));
      g.fillStyle = gr; g.fillRect(x, top, bw, bh);
      if (r() < 0.75) { g.fillStyle = rgb(GOLD, 0.95 + 0.15 * r()); for (const z of [top + bh * 0.1, h - bh * 0.1]) g.fillRect(x + 1, z, bw - 2, 3); g.fillRect(x + 1, top + bh * 0.1 + 6, bw - 2, 1.5); }
      if (r() < 0.55) { g.fillStyle = rgb(t, 0.55); g.fillRect(x + 2, top + bh * 0.24, bw - 4, bh * 0.14); g.strokeStyle = rgba(GOLD, 0.8); g.lineWidth = 1; g.strokeRect(x + 2, top + bh * 0.24, bw - 4, bh * 0.14); }
      g.strokeStyle = INKC(0.6); g.lineWidth = 1.5; g.strokeRect(x, top, bw, bh);
      x += bw + (r() < 0.15 ? 1.5 : 0);
    }
    const sh = g.createLinearGradient(0, 0, 0, h * 0.3); sh.addColorStop(0, 'rgba(36,24,24,0.5)'); sh.addColorStop(1, 'rgba(36,24,24,0)'); g.fillStyle = sh; g.fillRect(0, 0, w, h * 0.3);
    brushwork(g, w, h, r, { blobs: 8, strokes: 30, a: 0.05 });
  });
  const SP = Array.from({ length: 6 }, spinesTex);
  // a raised wood panel; carved: a lozenge cut in its field (the reference's geometric cabinet carving)
  const panelTex = (base, carved, w0 = 256, h0 = 384, m = 28) => tex(w0, h0, (g, w, h) => {
    g.fillStyle = rgb(base, 0.9); g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(m, m, w - m, h - m); gr.addColorStop(0, rgb(base, 1.15)); gr.addColorStop(1, rgb(base, 0.88)); g.fillStyle = gr; g.fillRect(m, m, w - 2 * m, h - 2 * m);
    for (let i = 0; i < 26; i++) { g.strokeStyle = rgba(base, 0.35, r() < 0.5 ? 0.7 : 1.3); g.lineWidth = 1 + 2 * r(); const x = m + (w - 2 * m) * r(); g.beginPath(); g.moveTo(x, m); g.bezierCurveTo(x + 8 * (r() - 0.5), h * 0.4, x + 8 * (r() - 0.5), h * 0.6, x + 6 * (r() - 0.5), h - m); g.stroke(); }
    g.lineWidth = 5; g.strokeStyle = 'rgba(255,236,200,0.25)'; g.beginPath(); g.moveTo(m, h - m); g.lineTo(m, m); g.lineTo(w - m, m); g.stroke();
    g.strokeStyle = 'rgba(36,20,20,0.35)'; g.beginPath(); g.moveTo(w - m, m); g.lineTo(w - m, h - m); g.lineTo(m, h - m); g.stroke();
    if (carved) { const cx = w / 2, cy = h / 2, a = (w - 2 * m) * 0.38, b = (h - 2 * m) * 0.38;
      for (const [k, col] of [[1, rgb(base, 0.78)], [0.6, rgb(base, 1.05)]]) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - b * k); g.lineTo(cx + a * k, cy); g.lineTo(cx, cy + b * k); g.lineTo(cx - a * k, cy); g.closePath(); g.fill(); g.strokeStyle = INKC(0.55); g.lineWidth = 2; g.stroke(); }
      g.fillStyle = rgb(GOLD, 0.9); g.beginPath(); g.arc(cx, cy, 7, 0, 7); g.fill(); g.strokeStyle = INKC(0.6); g.lineWidth = 1.5; g.stroke(); }
    g.strokeStyle = INKC(0.7); g.lineWidth = 3; g.strokeRect(m, m, w - 2 * m, h - 2 * m); g.strokeRect(2, 2, w - 4, h - 4);
    brushwork(g, w, h, r, { blobs: 8, strokes: 30, a: 0.05 });
  });
  // brass lattice over the books: diagonals, a rosette where they cross, a frame (clear between the bars)
  const latticeTex = tex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); const s = 64;
    for (const [col, lw] of [[INKC(0.6), 6], [rgb(GOLD), 3.5]]) { g.strokeStyle = col; g.lineWidth = lw;
      for (let k = -w; k <= 2 * w; k += s) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k, 0); g.lineTo(k - h, h); g.stroke(); } }
    for (let x = 0; x <= w; x += s / 2) for (let y = 0; y <= h; y += s / 2) if (((x + y) / (s / 2)) % 2 === 0) { g.fillStyle = rgb(GOLD, 1.08); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); g.strokeStyle = INKC(0.6); g.lineWidth = 1.5; g.stroke(); }
  }, { repeat: [2, 4] });
  const marbleTex = tex(512, 512, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, rgb(SLATE, 1.25)); gr.addColorStop(1, rgb(SLATE, 1.0)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 18; i++) { const light = i % 3 !== 0; g.strokeStyle = light ? `rgba(206,200,186,${0.15 + 0.25 * r()})` : 'rgba(26,32,44,0.3)'; g.lineWidth = 1 + 2.5 * r();
      const x = w * r(), y = h * r(); g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 200 * (r() - 0.3), y + 120 * (r() - 0.5), x + 260 * r(), y + 200 * (r() - 0.5), x + 380 * (r() - 0.2), y + 260 * (r() - 0.5)); g.stroke(); }
    brushwork(g, w, h, r, { blobs: 16, strokes: 40, a: 0.06 });
  });
  const fireTex = tex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgb(48,36,38)'); gr.addColorStop(1, 'rgb(86,58,50)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(30,20,22,0.45)'; g.lineWidth = 2;
    for (let j = 0, y = 0; y < h; j++, y += 22) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); for (let x = (j % 2) * 24; x < w; x += 48) { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 22); g.stroke(); } }
    const glow = g.createRadialGradient(w / 2, h, 10, w / 2, h, h * 0.8); glow.addColorStop(0, 'rgba(255,150,70,0.55)'); glow.addColorStop(1, 'rgba(255,120,50,0)'); g.fillStyle = glow; g.fillRect(0, 0, w, h);
    brushwork(g, w, h, r, { blobs: 6, strokes: 20, a: 0.06 });
  });
  // the painting over the mantel: a moonlit lake between hills
  const paintTex = tex(384, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.6); sky.addColorStop(0, rgb(NAVY, 1.1)); sky.addColorStop(1, rgb(SLATE, 1.5)); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    const moon = g.createRadialGradient(w * 0.7, h * 0.24, 4, w * 0.7, h * 0.24, 60); moon.addColorStop(0, rgba(GOLD, 0.9, 1.2)); moon.addColorStop(0.25, rgba(GOLD, 0.35)); moon.addColorStop(1, rgba(GOLD, 0)); g.fillStyle = moon; g.fillRect(0, 0, w, h);
    g.fillStyle = rgb(GOLD, 1.2); g.beginPath(); g.arc(w * 0.7, h * 0.24, 13, 0, 7); g.fill();
    for (const [y0, k] of [[0.46, 1.25], [0.54, 0.95]]) { g.fillStyle = rgb(SLATE, k); g.beginPath(); g.moveTo(0, h * 0.62); for (let x = 0; x <= w; x += 32) g.lineTo(x, h * (y0 + 0.08 * Math.sin(x / w * 5 + k * 3) + 0.03 * r())); g.lineTo(w, h * 0.62); g.fill(); }
    g.fillStyle = rgb(NAVY, 1.3); g.fillRect(0, h * 0.62, w, h * 0.38);
    for (let i = 0; i < 14; i++) { g.strokeStyle = rgba(GOLD, 0.25 + 0.4 * r()); g.lineWidth = 2 + 2 * r(); const y = h * (0.65 + 0.3 * r()), x = w * 0.7 + (r() - 0.5) * 60; g.beginPath(); g.moveTo(x - 20, y); g.lineTo(x + 20, y); g.stroke(); }
    for (let i = 0; i < 10; i++) { g.fillStyle = rgb(NAVY, 0.9 + 0.2 * r()); g.beginPath(); g.ellipse(w * 0.05 + w * 0.3 * r(), h * (0.5 + 0.08 * r()), 14 + 10 * r(), 26 + 14 * r(), 0, 0, 7); g.fill(); }
    brushwork(g, w, h, r, { blobs: 12, strokes: 60, a: 0.07 });
  });
  // the night past the pane: a navy sky, the moon, stars, rooftops with a few warm panes
  const nightTex = tex(512, 384, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.8); sky.addColorStop(0, rgb(NAVY, 0.95)); sky.addColorStop(1, rgb(SLATE, 1.35)); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(240,226,190,${0.3 + 0.5 * r()})`; g.fillRect(w * r(), h * 0.55 * r(), 2, 2); }
    const moon = g.createRadialGradient(w * 0.32, h * 0.26, 6, w * 0.32, h * 0.26, 110); moon.addColorStop(0, 'rgba(250,236,196,0.8)'); moon.addColorStop(0.3, 'rgba(201,164,92,0.25)'); moon.addColorStop(1, 'rgba(201,164,92,0)'); g.fillStyle = moon; g.fillRect(0, 0, w, h);
    g.fillStyle = 'rgb(244,230,190)'; g.beginPath(); g.arc(w * 0.32, h * 0.26, 22, 0, 7); g.fill();
    for (let x = 0, i = 0; x < w; i++) { const bw = 50 + 70 * r(), bh = h * (0.25 + 0.2 * r()); g.fillStyle = rgb(NAVY, 1.25 + 0.2 * (i % 2)); g.fillRect(x, h - bh, bw, bh);
      g.beginPath(); g.moveTo(x - 4, h - bh); g.lineTo(x + bw / 2, h - bh - 26); g.lineTo(x + bw + 4, h - bh); g.fill(); g.fillRect(x + bw * 0.7, h - bh - 34, 10, 26);
      for (let k = 0; k < 4; k++) if (r() < 0.35) { g.fillStyle = 'rgb(232,186,104)'; g.fillRect(x + 8 + (bw - 24) * r(), h - bh + 14 + (bh - 30) * r(), 10, 13); }
      g.strokeStyle = INKC(0.35); g.lineWidth = 1.5; g.strokeRect(x, h - bh, bw, bh); x += bw + 6; }
    brushwork(g, w, h, r, { blobs: 10, strokes: 30, a: 0.05 });
  });
  const rugTex = tex(512, 384, (g, w, h) => {
    const F = 26, x0 = F, x1 = w - F;
    g.fillStyle = rgb(NAVY, 1.35); g.fillRect(x0, 0, x1 - x0, h);
    for (const [i, col] of [[10, rgb(GOLD, 0.9)], [26, rgb(WOOD, 1.1)], [34, rgb(GOLD, 0.8)]]) { g.strokeStyle = col; g.lineWidth = i === 26 ? 12 : 5; g.strokeRect(x0 + i, i, x1 - x0 - 2 * i, h - 2 * i); }
    const cx = w / 2, cy = h / 2;
    for (const [k, col] of [[1, rgb(WOOD, 1.05)], [0.72, rgb(GOLD, 0.85)], [0.45, rgb(NAVY, 1.6)], [0.2, rgb(GOLD, 1.0)]]) { g.fillStyle = col; g.beginPath(); g.moveTo(cx, cy - 110 * k); g.lineTo(cx + 160 * k, cy); g.lineTo(cx, cy + 110 * k); g.lineTo(cx - 160 * k, cy); g.closePath(); g.fill(); g.strokeStyle = INKC(0.4); g.lineWidth = 2; g.stroke(); }
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) { g.fillStyle = rgb(WOOD, 1.0); g.beginPath(); g.moveTo(cx + sx * (cx - x0 - 46), cy + sy * (cy - 46)); g.lineTo(cx + sx * (cx - x0 - 130), cy + sy * (cy - 46)); g.lineTo(cx + sx * (cx - x0 - 46), cy + sy * (cy - 110)); g.closePath(); g.fill(); }
    for (let i = 0; i < 2400; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,240,210,0.08)' : 'rgba(30,20,24,0.12)'; g.fillRect(x0 + (x1 - x0) * r(), h * r(), 5, 2); }
    g.strokeStyle = 'rgb(196,178,140)'; g.lineWidth = 2.5; for (let y = 4; y < h; y += 8) for (const [a, b] of [[2, x0], [x1, w - 2]]) { g.beginPath(); g.moveTo(a, y); g.lineTo(b, y + 1.5); g.stroke(); }
    g.strokeStyle = INKC(0.55); g.lineWidth = 3; g.strokeRect(x0, 2, x1 - x0, h - 4);
  });
  // tooled leather: a desk inset or a buttoned chair
  const leatherTex = (base, tufted, w0 = 256, h0 = 256) => tex(w0, h0, (g, w, h) => {
    g.fillStyle = rgb(base); g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,240,220,0.06)' : 'rgba(20,14,16,0.1)'; g.beginPath(); g.ellipse(w * r(), h * r(), 10 + 30 * r(), 6 + 20 * r(), r() * 3, 0, 7); g.fill(); }
    if (tufted) { const s = 48;
      for (let y = 0, j = 0; y <= h + s; y += s / 2, j++) for (let x = (j % 2) * s / 2; x <= w + s; x += s) {
        const pg = g.createRadialGradient(x, y - 6, 2, x, y, s * 0.5); pg.addColorStop(0, rgba(base, 0.5, 1.35)); pg.addColorStop(1, rgba(base, 0)); g.fillStyle = pg; g.fillRect(x - s / 2, y - s / 2, s, s); }
      g.strokeStyle = rgba(base, 0.8, 0.55); g.lineWidth = 2;
      for (let k = -h; k < w + h; k += s) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k + h, 0); g.lineTo(k, h); g.stroke(); }
      for (let y = 0, j = 0; y <= h; y += s / 2, j++) for (let x = (j % 2) * s / 2; x <= w; x += s) { g.fillStyle = rgb(base, 0.55); g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); }
    } else { g.strokeStyle = rgb(GOLD, 0.95); g.lineWidth = 2.5; g.strokeRect(10, 10, w - 20, h - 20); g.lineWidth = 1.2; g.strokeRect(17, 17, w - 34, h - 34); }
    brushwork(g, w, h, r, { blobs: 6, strokes: 20, a: 0.05 });
  });
  const pageTex = tex(256, 256, (g, w, h) => {
    g.fillStyle = 'rgb(226,212,178)'; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(92,64,58,0.45)'; g.lineWidth = 2; for (let y = 30; y < h - 24; y += 12) { g.beginPath(); g.moveTo(22, y); g.lineTo(22 + (w - 44) * (y % 72 === 66 ? 0.5 : 0.9 + 0.1 * r()), y); g.stroke(); }
    const e = g.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(120,90,60,0.25)'); e.addColorStop(0.15, 'rgba(120,90,60,0)'); g.fillStyle = e; g.fillRect(0, 0, w, h);
    g.strokeStyle = INKC(0.4); g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  });
  const globeTex = tex(512, 256, (g, w, h) => {
    g.fillStyle = 'rgb(206,182,132)'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { const x = w * r(), y = h * (0.2 + 0.6 * r()); g.fillStyle = rgb(WOOD, 1.25 + 0.2 * r());
      g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283, rr = (30 + 40 * r()) * (0.7 + 0.3 * Math.sin(a * 3)); g.lineTo(x + rr * Math.cos(a) * 1.4, y + rr * Math.sin(a)); } g.closePath(); g.fill(); g.strokeStyle = INKC(0.5); g.lineWidth = 1.5; g.stroke(); }
    g.strokeStyle = INKC(0.25); g.lineWidth = 1; for (let x = 0; x < w; x += w / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = h / 6; y < h; y += h / 6) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = rgb(GOLD, 0.8); g.lineWidth = 2.5; g.beginPath(); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke();
    brushwork(g, w, h, r, { blobs: 10, strokes: 30, a: 0.06 });
  });
  const dialTex = tex(128, 128, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = 'rgb(232,220,190)'; g.beginPath(); g.arc(w / 2, h / 2, w / 2 - 4, 0, 7); g.fill();
    g.strokeStyle = rgb(GOLD, 0.8); g.lineWidth = 4; g.stroke();
    g.strokeStyle = INKC(0.8); g.lineWidth = 2; for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; g.beginPath(); g.moveTo(w / 2 + 44 * Math.cos(a), h / 2 + 44 * Math.sin(a)); g.lineTo(w / 2 + 52 * Math.cos(a), h / 2 + 52 * Math.sin(a)); g.stroke(); }
    g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + 22, h / 2 - 20); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 - 4, h / 2 - 38); g.stroke();
  });

  // ---------------------------------------------------------------- materials
  const wallM = mat(SURF.plaster(SLATE.map(v => v * 1.3), 5), 0.92, { repeat: [6, 1] }), ceilM = solid([0.34, 0.3, 0.28], 0.95);
  const FP = planks({ base: [0.36, 0.24, 0.15], n: 4, seed: 53 }), floorM = withN(mat(FP.map, 0.7, { repeat: [30, 8] }), FP, [30, 8]);
  const TP = planks({ base: [0.46, 0.26, 0.16], n: 4, seed: 17 }), topM = withN(mat(TP.map, 0.5, { repeat: [3, 1] }), TP, [3, 1]);
  const woodM = solid(WOOD, 0.6), woodDark = solid(WOOD.map(v => v * 0.78), 0.65), backM = solid([0.3, 0.2, 0.15], 0.8);
  const brass = solid(GOLD.map(v => v * 1.1), 0.35, { metal: 0.7 }), iron = solid([0.3, 0.26, 0.28], 0.5, { metal: 0.3 });
  const marbleM = mat(marbleTex, 0.3), cream = solid([0.9, 0.85, 0.74], 0.6);
  const doorPlain = panelTex(WOOD, false), doorCarved = panelTex(WOOD, true), drawerM = panelTex(WOOD.map(v => v * 1.08), false, 384, 96, 12);
  const wainM = mat(panelTex(WOOD.map(v => v * 0.9), false, 256, 256, 22), 0.7, { repeat: [24, 1] }), wainSide = mat(panelTex(WOOD.map(v => v * 0.9), false, 256, 256, 22), 0.7, { repeat: [18, 1] });
  const deskLeather = leatherTex(NAVY.map(v => v * 1.6), false, 512, 256), chairM = mat(leatherTex(SLATE, true), 0.45), armM = mat(leatherTex(WOOD.map(v => v * 1.05), true), 0.45);
  const bookM = LEATHER.map(t => solid(t, 0.6));

  // ---------------------------------------------------------------- the room: plank floor, slate plaster over wood panelling, the back wall cut for the pane
  K.box([-7.3, -12, -0.2], [13.3, 4.5, 0], floorM, { r: 0, cast: false });
  K.box([-7.3, -12, H], [13.3, 4.5, H + 0.15], ceilM, { r: 0, cast: false });
  K.box([-7.3, -12, 0], [-7.0, WY, H], wallM, { r: 0 }); K.box([13.0, -12, 0], [13.3, WY, H], wallM, { r: 0 });
  const PX0 = 9.7, PX1 = 11.3, PZ0 = 0.95, PZ1 = 2.55;
  K.box([-7.3, WY, 0], [PX0, WY + 0.25, H], wallM, { r: 0 }); K.box([PX1, WY, 0], [13.3, WY + 0.25, H], wallM, { r: 0 });
  K.box([PX0, WY, 0], [PX1, WY + 0.25, PZ0], wallM, { r: 0 }); K.box([PX0, WY, PZ1], [PX1, WY + 0.25, H], wallM, { r: 0 });
  c.windowY(K, { cx: 10.5, y: WY, z0: PZ0, w: PX1 - PX0, h: PZ1 - PZ0, frame: woodDark, view: nightTex, viewK: 0.85, mull: [2, 3] });
  K.box([-7.0, WY - 0.025, 0], [13.0, WY, 0.88], wainM, { r: 0 }); K.box([-7.0, WY - 0.05, 0.86], [13.0, WY, 0.92], woodDark, { r: 0.006 });
  K.box([-7.0, -12, 0], [-6.975, WY, 0.88], wainSide, { r: 0 }); K.box([12.975, -12, 0], [13.0, WY, 0.88], wainSide, { r: 0 });
  for (const [a, b] of [[-7.0, -6.95], [12.95, 13.0]]) K.box([a, -12, 0.86], [b, WY, 0.92], woodDark, { r: 0.006 });
  K.box([-7.0, WY - 0.3, H - 0.14], [13.0, WY, H], woodM, { r: 0.01 }); K.box([-7.0, WY - 0.32, H - 0.17], [13.0, WY - 0.3, H - 0.15], brass, { r: 0 });

  // ---------------------------------------------------------------- bookcases: panelled cupboards below, shelves of spines above, brass lattice on every other bay
  const cases = (x0, x1, carved, grille) => {
    const n = Math.max(1, Math.round((x1 - x0) / 0.9)), bw = (x1 - x0) / n, UZ0 = 0.92, UZ1 = H - 0.26;
    K.box([x0, CF - 0.04, 0.08], [x1, WY, 0.84], woodM, { r: 0.008 }); K.box([x0 + 0.02, CF, 0], [x1 - 0.02, WY, 0.08], woodDark, { r: 0 });
    for (let i = 0; i < n; i++) { const cx = x0 + bw * (i + 0.5);
      K.card([cx, CF - 0.046, 0.46], bw - 0.05, 0.72, carved ? doorCarved : doorPlain, { rough: 0.6 });
      K.sphere([cx + (i % 2 ? -1 : 1) * (bw / 2 - 0.08), CF - 0.06, 0.62], 0.018, brass, { seg: 12 }); }
    K.box([x0 - 0.03, CF - 0.1, 0.84], [x1 + 0.03, WY, 0.92], woodDark, { r: 0.012 });
    K.box([x0, WY - 0.05, UZ0], [x1, WY - 0.02, UZ1], backM, { r: 0 });
    const rows = Math.round((UZ1 - UZ0) / 0.36), rh = (UZ1 - UZ0) / rows;
    for (let j = 0; j < rows; j++) { const z = UZ0 + j * rh;
      if (j) K.box([x0, CF + 0.02, z - 0.014], [x1, WY - 0.05, z + 0.014], woodM, { r: 0.004 });
      for (let i = 0; i < n; i++) { const cx = x0 + bw * (i + 0.5);
        K.card([cx, CF + 0.12, z + rh / 2], bw - 0.05, rh - 0.03, SP[Math.floor(r() * SP.length)], { rough: 0.75 });
        if (r() < 0.16) { const k = 2 + Math.floor(r() * 3), off = (r() - 0.5) * (bw - 0.4); let zz = z + 0.014;
          for (let q = 0; q < k; q++) { const t = 0.035 + 0.025 * r(), hw = 0.11 + 0.04 * r(); K.box([cx + off - hw, CF + 0.04, zz], [cx + off + hw, CF + 0.27, zz + t], bookM[Math.floor(r() * bookM.length)], { r: 0.006 }); zz += t; } } } }
    for (let i = 0; i <= n; i++) { const bx = x0 + i * bw; K.box([bx - 0.025, CF, UZ0], [bx + 0.025, WY - 0.02, UZ1], woodM, { r: 0.006 }); }
    if (grille) for (let i = 0; i < n; i += 2) K.card([x0 + bw * (i + 0.5), CF + 0.01, (UZ0 + UZ1) / 2], bw - 0.05, UZ1 - UZ0, latticeTex, { transparent: true, rough: 0.4 });
    K.box([x0 - 0.04, CF - 0.06, UZ1], [x1 + 0.04, WY, UZ1 + 0.12], woodM, { r: 0.012 });
    K.box([x0 - 0.045, CF - 0.07, UZ1 + 0.04], [x1 + 0.045, CF - 0.055, UZ1 + 0.06], brass, { r: 0 });
  };
  cases(-7.0, -1.7, false, true);
  cases(1.65, 9.25, true, true);

  // ---------------------------------------------------------------- the fireplace: a chimney breast, a slate marble surround, a mantel, a cold grate with embers
  K.box([-1.7, 3.75, 0], [-0.8, WY, H], wallM, { r: 0 }); K.box([0.2, 3.75, 0], [1.1, WY, H], wallM, { r: 0 }); K.box([-0.8, 3.75, 0.82], [0.2, WY, H], wallM, { r: 0 });
  for (const [a, b] of [[-1.7, -1.15], [0.55, 1.1]]) K.box([a, 3.73, 0], [b, 3.75, 0.88], wainM, { r: 0 });
  K.card([-0.3, 4.15, 0.41], 1.0, 0.82, fireTex, { rough: 0.9 });
  K.box([-1.15, 3.6, 0], [-0.8, 3.75, 1.1], marbleM, { r: 0.01 }); K.box([0.2, 3.6, 0], [0.55, 3.75, 1.1], marbleM, { r: 0.01 });
  K.box([-0.8, 3.6, 0.82], [0.2, 3.75, 1.1], marbleM, { r: 0.01 });
  K.box([-1.3, 3.5, 1.1], [0.7, 3.78, 1.17], woodDark, { r: 0.012 }); K.box([-1.32, 3.48, 1.17], [0.72, 3.78, 1.19], woodM, { r: 0.008 });
  K.box([-1.35, 3.2, 0], [0.75, 4.15, 0.035], marbleM, { r: 0.008, cast: false });
  for (const x of [-0.65, 0.05]) K.box([x - 0.02, 3.8, 0.035], [x + 0.02, 4.05, 0.2], iron, { r: 0.006 });
  for (let k = 0; k < 5; k++) K.box([-0.65 + k * 0.175 - 0.008, 3.8, 0.035], [-0.65 + k * 0.175 + 0.008, 3.82, 0.26], iron, { r: 0.003 });
  K.box([-0.67, 3.8, 0.2], [0.07, 4.05, 0.22], iron, { r: 0.004 });
  for (const [dx, z, rot] of [[-0.05, 0.27, 0], [0.05, 0.36, 0.25]]) { const lg = K.cyl([-0.3 + dx, 3.93, z], 0.055, 0.62, solid([0.4, 0.27, 0.18], 0.9), { axis: 'x', seg: 12 }); lg.rotation.y = rot; }
  for (let k = 0; k < 7; k++) K.sphere([-0.55 + 0.5 * r(), 3.88 + 0.12 * r(), 0.23 + 0.03 * r()], 0.03 + 0.02 * r(), c.glowMat([1.0, 0.5 - 0.15 * r(), 0.18], 1.1), { seg: 8 });
  c.light([-0.3, 3.7, 0.35], [1.0, 0.5, 0.22], 1.2, 2.6);
  K.cyl([-0.3, 3.38, 0.07], 0.018, 1.95, brass, { axis: 'x', seg: 12 }); for (const x of [-1.27, 0.67]) { K.box([x - 0.02, 3.38, 0.035], [x + 0.02, 3.62, 0.08], brass, { r: 0.006 }); K.sphere([x, 3.38, 0.09], 0.03, brass, { seg: 12 }); }
  // the painting in a gilt frame, a mantel clock, two candlesticks, a few books
  K.card([-0.3, 3.735, 1.95], 1.18, 0.78, paintTex, { rough: 0.7 });
  for (const [lo, hi] of [[[-0.96, 3.68, 1.5], [0.36, 3.75, 1.56]], [[-0.96, 3.68, 2.34], [0.36, 3.75, 2.4]], [[-0.96, 3.68, 1.56], [-0.89, 3.75, 2.34]], [[0.29, 3.68, 1.56], [0.36, 3.75, 2.34]]]) K.box(lo, hi, brass, { r: 0.012 });
  K.lathe([-0.3, 3.64, 1.19], [[0, 0], [0.13, 0], [0.13, 0.025], [0.1, 0.035], [0.1, 0.2], [0.07, 0.27], [0.02, 0.3], [0, 0.3]], woodM, { seg: 28 });
  K.card([-0.3, 3.535, 1.34], 0.13, 0.13, dialTex, { transparent: true, rough: 0.5 });
  for (const x of [-1.1, 0.5]) { K.lathe([x, 3.64, 1.19], [[0, 0], [0.06, 0], [0.06, 0.015], [0.02, 0.04], [0.015, 0.2], [0.035, 0.22], [0.03, 0.235], [0, 0.235]], brass, { seg: 18 }); K.cyl([x, 3.64, 1.48], 0.016, 0.12, cream, { seg: 10 }); }
  for (let q = 0, zz = 1.19; q < 3; q++) { const t = 0.035 + 0.01 * q; K.box([0.08 - 0.01 * q, 3.56, zz], [0.3 + 0.01 * q, 3.74, zz + t], bookM[(q * 3 + 1) % bookM.length], { r: 0.005 }); zz += t; }

  // ---------------------------------------------------------------- the brass sconce by the breast (unlit: the light promise turns it on)
  { const [x, y, z] = c.place.lightAt;
    K.box([x - 0.05, WY - 0.03, z - 0.18], [x + 0.05, WY, z + 0.02], brass, { r: 0.008 });
    K.cyl([x, (y + WY) / 2, z - 0.1], 0.012, WY - y, brass, { axis: 'y', seg: 10 });
    K.lathe([x, y, z - 0.12], [[0, 0], [0.04, 0], [0.025, 0.05], [0, 0.05]], brass, { seg: 16 });
    K.sphere([x, y, z - 0.02], 0.045, cream, { seg: 14 });
    K.lathe([x, y, z - 0.06], [[0.11, 0], [0.105, 0.02], [0.07, 0.17], [0.065, 0.18]], solid(GOLD.map(v => v * 0.95), 0.8, { }), { seg: 24 }); }

  // ---------------------------------------------------------------- curtains either side of the pane, a brass rod
  { const V = velvet({ base: SLATE.map(v => v * 1.2), folds: 6, seed: 37, fringe: false });
    const cm = withN(mat(V.map, 0.85, { side: THREE.DoubleSide }), V);
    for (const cx of [PX0 - 0.12, PX1 + 0.12]) { const cg = new THREE.PlaneGeometry(0.62, 2.7, 40, 1), p = cg.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, 0.04 * Math.sin((x + 0.31) / 0.62 * Math.PI * 7)); }
      cg.computeVertexNormals(); const m = new THREE.Mesh(cg, cm); m.position.copy(c.B(cx, WY - 0.2, 1.42)); K.add(m); }
    K.cyl([10.5, WY - 0.2, 2.8], 0.018, 2.6, brass, { axis: 'x', seg: 10 }); for (const x of [9.2, 11.8]) K.sphere([x, WY - 0.2, 2.8], 0.035, brass, { seg: 12 }); }

  // ---------------------------------------------------------------- the rug and the pedestal desk: brass bails, a leather inset, a lamp, a book, a writing box
  K.card([3.6, 1.0, 0.005], 5.4, 3.8, rugTex, { rotX: -90, rough: 0.95 });
  const DX0 = 2.55, DX1 = 4.65, DY0 = 1.75, DY1 = 2.65, TZ = 0.74, TT = TZ + 0.04;
  const bail = (x, y, z, s = 1) => { K.box([x - 0.055 * s, y + 0.004, z - 0.012], [x + 0.055 * s, y + 0.01, z + 0.014], brass, { r: 0.003 }); const t = K.torus([x, y - 0.004, z + 0.008], 0.045 * s, 0.006, brass, { arc: Math.PI, rx: 0, seg: 14 }); t.rotation.z = Math.PI; };
  for (const [a, b] of [[2.6, 3.22], [3.98, 4.6]]) {
    K.box([a, DY0, 0.08], [b, DY1, TZ], woodM, { r: 0.01 }); K.box([a + 0.02, DY0 + 0.03, 0], [b - 0.02, DY1 - 0.03, 0.08], woodDark, { r: 0 });
    const dz = (TZ - 0.1) / 4;
    for (let k = 0; k < 4; k++) { const zc = 0.1 + dz * (k + 0.5); K.card([(a + b) / 2, DY0 - 0.006, zc], b - a - 0.06, dz - 0.025, drawerM, { rough: 0.55 }); bail((a + b) / 2, DY0 - 0.016, zc + 0.01); } }
  K.box([3.22, DY0, TZ - 0.14], [3.98, DY1, TZ], woodM, { r: 0.008 });
  K.card([3.6, DY0 - 0.006, TZ - 0.07], 0.7, 0.11, drawerM, { rough: 0.55 }); bail(3.6, DY0 - 0.016, TZ - 0.065, 0.8);
  K.box([3.22, DY1 - 0.06, 0.12], [3.98, DY1 - 0.03, TZ - 0.14], woodDark, { r: 0 });
  K.box([DX0, DY0 - 0.04, TZ], [DX1, DY1 + 0.04, TT], topM, { r: 0.012 });
  K.card([3.6, 2.2, TT + 0.0015], 1.72, 0.66, deskLeather, { rotX: -90, rough: 0.65 });
  // the banker's lamp: a brass foot and stem, a glowing gold shade over the bulb (the first practical)
  { const [x, y, z] = c.place.practicals[0];
    K.lathe([x, y, TT], [[0, 0], [0.1, 0], [0.1, 0.015], [0.06, 0.03], [0.025, 0.055], [0, 0.055]], brass, { seg: 24 });
    K.cyl([x, y + 0.02, (TT + 0.055 + z + 0.13) / 2], 0.012, z + 0.13 - TT - 0.055, brass, { seg: 10 });
    K.lathe([x, y, z - 0.06], [[0.17, 0], [0.165, 0.02], [0.12, 0.12], [0.05, 0.17], [0, 0.18]], c.glowMat([0.95, 0.72, 0.36], 1.05), { seg: 28 });
    K.torus([x, y, z - 0.06], 0.17, 0.008, brass, { seg: 32 });
    c.practical('bulb', [x, y, z], [1.0, 0.8, 0.5]); }
  // the open book on the leather, papers, an inkwell and pen, a writing box, a stack of books
  K.box([3.3, 1.92, TT], [3.82, 2.24, TT + 0.01], bookM[1], { r: 0.004 });
  for (const [a, b, rz] of [[3.32, 3.56, 0.04], [3.56, 3.8, -0.04]]) { const pg = K.box([a, 1.94, TT + 0.01], [b, 2.22, TT + 0.03], mat(pageTex, 0.8), { r: 0.006 }); pg.rotation.z = rz; }
  for (const [x, y, rot] of [[3.02, 2.0, 14], [3.1, 2.05, -8]]) K.card([x, y, TT + 0.003 + (rot > 0 ? 0 : 0.001)], 0.21, 0.29, pageTex, { rotX: -90, rotZ: rot, rough: 0.85 });
  K.lathe([3.98, 2.12, TT], [[0, 0], [0.04, 0], [0.045, 0.04], [0.02, 0.06], [0.022, 0.07], [0, 0.07]], solid(NAVY.map(v => v * 1.8), 0.25), { seg: 18 });
  K.cyl([3.92, 1.98, TT + 0.008], 0.007, 0.16, brass, { axis: 'x', seg: 8 });
  K.box([3.72, 2.36, TT], [4.14, 2.6, TT + 0.16], woodM, { r: 0.012 }); K.box([3.71, 2.35, TT + 0.15], [4.15, 2.61, TT + 0.175], woodDark, { r: 0.01 });
  K.box([3.9, 2.344, TT + 0.07], [3.96, 2.35, TT + 0.12], brass, { r: 0.002 }); for (const x of [3.74, 4.12]) K.box([x - 0.012, 2.344, TT + 0.02], [x + 0.012, 2.35, TT + 0.14], brass, { r: 0.002 });
  for (let q = 0, zz = TT; q < 3; q++) { const t = 0.04 + 0.015 * r(); K.box([4.27 + 0.01 * q, 2.24 - 0.01 * q, zz], [4.55 - 0.01 * q, 2.56 - 0.01 * q, zz + t], bookM[(q * 2 + 3) % bookM.length], { r: 0.006 }); zz += t; }

  // ---------------------------------------------------------------- the tufted desk chair behind the desk
  { const x = 3.6, y = 3.08;
    K.cyl([x, y, 0.22], 0.03, 0.36, iron, { seg: 10 }); for (let k = 0; k < 5; k++) { const a = k / 5 * 6.283; K.box([x + 0.28 * Math.cos(a) - 0.02, y + 0.28 * Math.sin(a) - 0.02, 0.04], [x + 0.28 * Math.cos(a) + 0.02, y + 0.28 * Math.sin(a) + 0.02, 0.08], iron, { r: 0.008 }); }
    K.box([x - 0.29, y - 0.26, 0.4], [x + 0.29, y + 0.2, 0.52], chairM, { r: 0.05 });
    K.box([x - 0.31, y + 0.14, 0.46], [x + 0.31, y + 0.3, 1.16], chairM, { r: 0.07 });
    for (const s of [-1, 1]) { K.box([x + s * 0.31 - 0.06, y - 0.24, 0.5], [x + s * 0.31 + 0.06, y + 0.22, 0.66], chairM, { r: 0.05 }); } }

  // ---------------------------------------------------------------- the reading corner: a buttoned leather armchair, a side table, the floor lamp (the second practical)
  { const x0 = 11.78, x1 = 12.78, y0 = 2.75, y1 = 3.55;
    K.box([x0 + 0.12, y0, 0.1], [x1 - 0.12, y1, 0.45], armM, { r: 0.06 });
    K.box([x0 + 0.16, y0 - 0.03, 0.45], [x1 - 0.16, y1 - 0.2, 0.57], armM, { r: 0.06 });
    K.box([x0, y1 - 0.24, 0.42], [x1, y1, 1.02], armM, { r: 0.08 });
    for (const xa of [x0 + 0.1, x1 - 0.1]) { K.box([xa - 0.1, y0, 0.1], [xa + 0.1, y1, 0.64], armM, { r: 0.05 }); K.cyl([xa, (y0 + y1) / 2, 0.66], 0.11, y1 - y0, armM, { axis: 'y', seg: 18 }); }
    for (const xa of [x0 + 0.06, x1 - 0.06]) for (const ya of [y0 + 0.06, y1 - 0.06]) K.lathe([xa, ya, 0], [[0, 0], [0.025, 0], [0.035, 0.05], [0.03, 0.1], [0, 0.1]], woodDark, { seg: 12 });
    K.lathe([11.3, 2.55, 0], [[0, 0], [0.18, 0], [0.18, 0.025], [0.04, 0.06], [0.03, 0.5], [0.04, 0.55], [0.26, 0.55], [0.26, 0.58], [0, 0.58]], woodM, { seg: 28 });
    K.cyl([11.25, 2.5, 0.63], 0.04, 0.1, cream, { seg: 16 }); K.torus([11.3, 2.5, 0.63], 0.022, 0.006, cream, { rx: 0, seg: 12 });
    K.box([11.24, 2.6, 0.58], [11.46, 2.76, 0.62], bookM[2], { r: 0.005 });
    const [lx, ly, lz] = c.place.practicals[1]; c.practical('lamp', [lx, ly, lz], [1.0, 0.76, 0.44]); }

  // ---------------------------------------------------------------- the left: a library ladder on the bookcase, a globe on its stand, books on the floor
  { const lean = -Math.atan2(0.6, 2.7), L = Math.hypot(0.6, 2.7);
    for (const x of [-3.85, -3.4]) { const rail = K.box([x - 0.025, 3.5 - 0.03, 1.35 - L / 2], [x + 0.025, 3.5 + 0.03, 1.35 + L / 2], woodM, { r: 0.008 }); rail.rotation.x = lean; }
    for (let z = 0.3; z < 2.6; z += 0.32) K.cyl([-3.625, 3.2 + 0.6 * z / 2.7, z], 0.016, 0.45, brass, { axis: 'x', seg: 10 });
    K.cyl([-3.625, CF - 0.04, 2.72], 0.02, 0.6, brass, { axis: 'x', seg: 10 }); }
  { const x = -5.4, y = 2.6;
    K.lathe([x, y, 0], [[0, 0], [0.24, 0], [0.24, 0.03], [0.06, 0.06], [0.035, 0.12], [0.05, 0.3], [0.03, 0.5], [0.045, 0.6], [0, 0.6]], woodM, { seg: 24 });
    K.torus([x, y, 0.93], 0.33, 0.012, brass, { rx: 0, seg: 40 });
    const gm = mat(globeTex, 0.5); const gl = K.sphere([x, y, 0.93], 0.3, gm, { seg: 32 }); gl.rotation.z = 0.4; gl.rotation.y = 0.8; }
  for (let q = 0, zz = 0; q < 4; q++) { const t = 0.05 + 0.02 * r(), dx = (r() - 0.5) * 0.05; K.box([-2.55 + dx, 3.35, zz], [-2.15 + dx, 3.65, zz + t], bookM[(q * 3 + 2) % bookM.length], { r: 0.006 }); zz += t; }

  // ---------------------------------------------------------------- moonlight through the pane, a soft warm fill on the lead's line, the night sky past the pane
  K.area([10.5, 3.9, 1.75], [10.5, 0.4, 0.6], 1.6, 1.6, [0.62, 0.7, 0.92], 3.5);
  K.point([3.6, -2.4, 2.6], [0.96, 0.84, 0.7], 3, 12);
  K.point([-3.6, 0.6, 2.6], [0.78, 0.8, 0.95], 1.5, 9);
  K.skyDome({ zenith: '#1f2a3a', mid: '#2c3a50', horizon: '#3b4a5e', clouds: 0, r: 300 });
}
