export const PLACE = {"name":"village bullring","words":["bullring","bull ring","plaza de toros","bull gate"],"time":"day","dark":true,"practicals":[[-0.95,4.55,3.0],[3.95,4.55,3.0],[-1.4,5.0,7.15],[4.4,5.0,7.15]],"lightAt":[1.5,4.5,5.6],"srcR":0.35,"about":"the bull gate of a village bullring in Spain by day: whitewashed block walls with brick piers and lattice windows, an ochre portal with a brick arch and a red wooden gate, the ring's white tiers behind"};
// The front of a village bullring (the reference: a Spanish "plaza de toros" by day): the lead walks the paved apron in front
// of the portal; the red gate stands behind the lead where the walk starts (x 1.5), the whitewashed ring wall runs out both ways, the
// arena's upper tier curves away above it. Every surface is a painted canvas (blocks, brick, plaster, planks, tiles).
import { planks } from '/styles/stick-man/kit/props/craft/textures.js';
import { extrude } from '/styles/stick-man/kit/props/craft/mesh.js';

const GX = 1.5, WALL_Y = 5.0, WALL_H = 4.6, PORTAL_W = 6.4, DOOR_W = 2.6, DOOR_H = 3.5, PIER = 0.6, PANEL = 5.4;
const INKC = 'rgba(51,26,23,0.85)';

export async function make(c) {
  const { THREE, K, r, tex } = c;
  await c.loadP(['street/bench']);
  const W1 = [1, 1, 1];
  const mat = (map, rough = 0.85) => K.mat(W1, rough, { map });
  const speck = (g, w, h, n, a) => { for (let i = 0; i < n; i++) { const v = r(); g.fillStyle = v > 0.5 ? `rgba(255,248,232,${a})` : `rgba(70,46,34,${a})`; g.beginPath(); g.ellipse(r() * w, r() * h, 6 + 30 * r(), 4 + 14 * r(), r() * 3, 0, 7); g.fill(); } };
  const bricks = (g, x0, y0, w, h, bw, bh, base = [150, 70, 50]) => {
    g.fillStyle = 'rgb(206,188,162)'; g.fillRect(x0, y0, w, h);
    for (let y = y0, j = 0; y < y0 + h; y += bh, j++) for (let x = x0 - (j % 2) * bw / 2; x < x0 + w; x += bw) {
      const k = 0.82 + 0.3 * r(); g.fillStyle = `rgb(${base[0] * k | 0},${base[1] * k | 0},${base[2] * k | 0})`;
      g.fillRect(Math.max(x0, x + 2), y + 2, Math.min(bw - 4, x0 + w - x - 2), bh - 4); } };
  const lattice = (g, x, y, w, h) => {
    g.fillStyle = 'rgb(92,52,40)'; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgb(150,78,52)'; const s = w / 7; for (let i = 0; i < 7; i++) for (let j = 0; j < Math.round(h / s); j++) if ((i + j) % 2 === 0) g.fillRect(x + i * s + 2, y + j * s + 2, s - 4, s - 4);
    g.strokeStyle = INKC; g.lineWidth = 3; g.strokeRect(x, y, w, h); };

  // ---------------------------------------------------------------- painted maps
  // a wall panel between two piers: whitewashed block courses below, a brick band with four lattice openings above
  const panelLow = tex(1024, 640, (g, w, h) => {
    g.fillStyle = '#d8cfbd'; g.fillRect(0, 0, w, h);
    const rows = 9, cols = 9, bh = h / rows, bw = w / cols;
    for (let j = 0; j < rows; j++) for (let i = -1; i <= cols; i++) { const x = (i + (j % 2) * 0.5) * bw, k = 0.95 + 0.06 * r();
      g.fillStyle = `rgb(${238 * k | 0},${234 * k | 0},${224 * k | 0})`; g.fillRect(x + 3, j * bh + 3, bw - 6, bh - 6);
      g.fillStyle = 'rgba(255,252,240,0.5)'; g.fillRect(x + 3, j * bh + 3, bw - 6, 3); }
    const ww = 150, wh = 170, wx = w / 2 - ww / 2, wy = h * 0.28;
    bricks(g, wx - 34, wy - 34, ww + 68, wh + 68, 34, 17); lattice(g, wx, wy, ww, wh);
    speck(g, w, h, 70, 0.05); const gr = g.createLinearGradient(0, h * 0.75, 0, h); gr.addColorStop(0, 'rgba(120,90,60,0)'); gr.addColorStop(1, 'rgba(120,90,60,0.35)'); g.fillStyle = gr; g.fillRect(0, h * 0.75, w, h * 0.25);
  });
  const panelHigh = tex(1024, 200, (g, w, h) => { bricks(g, 0, 0, w, h, 44, 20); for (let i = 0; i < 4; i++) lattice(g, 40 + i * 250, 34, 190, 132); speck(g, w, h, 30, 0.05); });
  const pierTex = tex(128, 1024, (g, w, h) => { bricks(g, 0, 0, w, h, 64, 26); speck(g, w, h, 20, 0.05); });
  const brickArch = tex(512, 512, (g, w, h) => { bricks(g, 0, 0, w, h, 48, 22); speck(g, w, h, 30, 0.05); });
  const ochre = tex(1024, 1024, (g, w, h) => { g.fillStyle = '#d8b878'; g.fillRect(0, 0, w, h); speck(g, w, h, 220, 0.06);
    for (let i = 0; i < 12; i++) { const x = r() * w, y = h * (0.3 + 0.5 * r()); const gr = g.createLinearGradient(0, y, 0, y + 160); gr.addColorStop(0, 'rgba(140,108,70,0.18)'); gr.addColorStop(1, 'rgba(140,108,70,0)'); g.fillStyle = gr; g.fillRect(x, y, 14 + 20 * r(), 160); } });
  const tiles = tex(512, 128, (g, w, h) => { g.fillStyle = 'rgb(140,64,40)'; g.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 32) { const gr = g.createLinearGradient(x, 0, x + 32, 0); gr.addColorStop(0, 'rgb(150,70,44)'); gr.addColorStop(0.5, 'rgb(206,112,70)'); gr.addColorStop(1, 'rgb(128,56,36)'); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 2, 0, 28, h, 12); g.fill(); g.strokeStyle = INKC; g.lineWidth = 2; g.stroke(); } });
  const pave = tex(512, 512, (g, w, h) => { g.fillStyle = 'rgb(176,150,112)'; g.fillRect(0, 0, w, h); const n = 4, s = w / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = 0.92 + 0.12 * r(); g.fillStyle = `rgb(${218 * k | 0},${196 * k | 0},${150 * k | 0})`; g.fillRect(i * s + 3, j * s + 3, s - 6, s - 6); }
    speck(g, w, h, 90, 0.05); }, { repeat: [40, 40] });
  const road = tex(512, 512, (g, w, h) => { g.fillStyle = 'rgb(120,118,120)'; g.fillRect(0, 0, w, h); speck(g, w, h, 160, 0.06); }, { repeat: [30, 4] });
  const sign = tex(1024, 256, (g, w, h) => { g.fillStyle = '#ece0c2'; g.fillRect(0, 0, w, h); speck(g, w, h, 30, 0.05);
    g.fillStyle = 'rgb(58,34,30)'; g.font = '900 128px InterReel, Arial Black, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PLAZA DE TOROS', w / 2, h / 2 + 6);
    g.strokeStyle = INKC; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); });
  const fan = tex(512, 128, (g, w, h) => { g.fillStyle = 'rgb(88,58,44)'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgb(140,104,78)'; g.fillRect(0, h * 0.55, w, h * 0.45);
    g.strokeStyle = 'rgb(60,40,36)'; g.lineWidth = 6; for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(w / 2, h); g.lineTo(i * w / 12, 0); g.stroke(); }
    g.fillStyle = '#ece0c2'; g.fillRect(w / 2 - 30, h * 0.2, 60, 46); g.fillStyle = 'rgb(58,34,30)'; g.font = '900 32px InterReel, Arial Black, sans-serif'; g.textAlign = 'center'; g.fillText('1910', w / 2, h * 0.2 + 34); });
  const tier = tex(256, 256, (g, w, h) => { g.fillStyle = 'rgb(236,226,204)'; g.fillRect(0, 0, w, h); speck(g, w, h, 20, 0.05);
    g.fillStyle = 'rgb(150,96,70)'; g.beginPath(); g.moveTo(60, h); g.lineTo(60, 110); g.arc(w / 2, 110, 68, Math.PI, 0); g.lineTo(196, h); g.fill();
    g.fillStyle = 'rgb(110,66,52)'; g.fillRect(60, 170, 136, 86); bricks(g, 0, 0, w, 26, 32, 13); }, { repeat: [28, 1] });
  const gateMap = planks({ base: [0.6, 0.17, 0.13], n: 5, seed: 23 });

  // ---------------------------------------------------------------- ground: the paved apron, the kerb and the village road on the camera side
  K.box([-60, -2.4, -0.05], [80, 120, 0], mat(pave, 0.95), { r: 0, cast: false });
  K.box([-60, -30, -0.06], [80, -2.4, -0.01], mat(road, 0.95), { r: 0, cast: false });
  K.box([-60, -2.62, -0.01], [80, -2.4, 0.06], K.mat([0.86, 0.82, 0.74], 0.9), { r: 0.01, cast: false });
  K.box([-60, -2.7, -0.008], [80, -2.62, -0.004], K.mat([0.9, 0.72, 0.2], 0.8), { r: 0, cast: false });

  // ---------------------------------------------------------------- the ring wall: whitewashed panels between brick piers, a tiled coping
  const lowM = mat(panelLow), highM = mat(panelHigh), pierM = K.mat(W1, 0.85, { map: pierTex }), tileM = mat(tiles, 0.7);
  const L0 = GX - PORTAL_W / 2, R0 = GX + PORTAL_W / 2, LOW = 3.4;
  const run = (from, dir, n) => { let x = from;
    for (let i = 0; i < n; i++) {
      const p0 = dir > 0 ? x : x - PIER, p1 = p0 + PIER; K.box([p0, WALL_Y - 0.12, 0], [p1, WALL_Y + 0.9, WALL_H], pierM, { r: 0.02 });
      x += dir * PIER; const a = dir > 0 ? x : x - PANEL, b = a + PANEL;
      K.box([a, WALL_Y, 0], [b, WALL_Y + 0.8, LOW], lowM, { r: 0.01 }); K.box([a, WALL_Y, LOW], [b, WALL_Y + 0.8, WALL_H - 0.2], highM, { r: 0.01 });
      K.box([a - 0.05, WALL_Y - 0.03, LOW - 0.06], [b + 0.05, WALL_Y + 0.8, LOW + 0.04], K.mat([0.66, 0.34, 0.22], 0.8), { r: 0.01 });
      x += dir * PANEL; }
    K.box([Math.min(from, x) - 0.1, WALL_Y - 0.25, WALL_H - 0.2], [Math.max(from, x) + 0.1, WALL_Y + 1.0, WALL_H], tileM, { r: 0.02 });
    K.box([Math.min(from, x) - 0.1, WALL_Y - 0.28, WALL_H - 0.24], [Math.max(from, x) + 0.1, WALL_Y + 1.0, WALL_H - 0.2], K.mat([0.93, 0.9, 0.84], 0.8), { r: 0 }); };
  run(L0, -1, 4); run(R0, 1, 4);

  // ---------------------------------------------------------------- the portal: an ochre front with a curved crown, the door cut through it
  const top = [];   // the crown line, right to left: straight shoulders, a curve up to the raised middle and a hump over the sign
  const hw = PORTAL_W / 2;
  top.push([hw, 5.7], [1.95, 5.7]);
  for (let i = 1; i <= 6; i++) { const t = i / 6; top.push([1.95 - 0.5 * t, 5.7 + 0.8 * Math.sin(t * Math.PI / 2)]); }
  for (let i = 1; i <= 12; i++) { const t = i / 12, x = 1.45 - 2.9 * t; top.push([x, 6.5 + 0.45 * Math.sin(t * Math.PI)]); }
  for (let i = 1; i <= 6; i++) { const t = i / 6; top.push([-1.45 - 0.5 * t, 6.5 - 0.8 * (1 - Math.cos(t * Math.PI / 2))]); }
  top.push([-hw, 5.7]);
  const doorPath = (p, dw, dh, rise) => { p.moveTo(-dw / 2, 0); p.lineTo(dw / 2, 0); p.lineTo(dw / 2, dh); p.quadraticCurveTo(0, dh + rise * 2, -dw / 2, dh); p.lineTo(-dw / 2, 0); };
  const front = new THREE.Shape(); front.moveTo(-hw, 0); front.lineTo(hw, 0); for (const [x, z] of top) front.lineTo(x, z); front.lineTo(-hw, 0);
  const hole = new THREE.Path(); doorPath(hole, DOOR_W, DOOR_H, 0.45); front.holes.push(hole);
  const at = (geo, x, yBack, m) => { const o = new THREE.Mesh(geo, m); o.position.copy(c.B(x, yBack, 0)); return K.add(o); };
  const PF = WALL_Y - 0.3;   // the portal's front face
  at(extrude(front, 0.9, { bevel: 0.03 }), GX, PF + 0.9, mat(ochre));
  // the brick arch round the door, standing proud of the plaster
  const arch = new THREE.Shape(); doorPath(arch, DOOR_W + 1.1, DOOR_H + 0.1, 0.8); const ah = new THREE.Path(); doorPath(ah, DOOR_W, DOOR_H, 0.45); arch.holes.push(ah);
  at(extrude(arch, 0.22, { bevel: 0.02 }), GX, PF + 0.02, mat(brickArch));
  for (const s of [-1, 1]) { const x0 = GX + s * (DOOR_W / 2 + 0.55);
    K.box([Math.min(x0, x0 + s * 0.55), PF - 0.32, 0], [Math.max(x0, x0 + s * 0.55), PF + 0.1, 4.1], mat(brickArch), { r: 0.02 });
    K.box([Math.min(x0, x0 + s * 0.55) - 0.05, PF - 0.36, 0], [Math.max(x0, x0 + s * 0.55) + 0.05, PF + 0.1, 0.7], mat(ochre), { r: 0.03 });
    K.box([Math.min(x0, x0 + s * 0.55) - 0.06, PF - 0.4, 4.1], [Math.max(x0, x0 + s * 0.55) + 0.06, PF + 0.1, 4.25], K.mat([0.66, 0.34, 0.22], 0.8), { r: 0.02 }); }
  // the name board over the arch in a brick frame, a brick cornice above
  K.box([GX - 1.75, PF - 0.28, 4.55], [GX + 1.75, PF + 0.05, 5.4], mat(brickArch), { r: 0.02 });
  K.card([GX, PF - 0.29, 4.97], 3.2, 0.72, sign, { rough: 0.85 });
  K.box([GX - 2.0, PF - 0.36, 5.4], [GX + 2.0, PF + 0.05, 5.55], K.mat([0.66, 0.34, 0.22], 0.8), { r: 0.02 });
  // the tiled crown along the top line
  const capPts = top.map(([x, z]) => new THREE.Vector2(x, z)), cap = new THREE.Shape();
  cap.moveTo(capPts[0].x + 0.12, capPts[0].y); for (const p of capPts) cap.lineTo(p.x, p.y + 0.0);
  for (const p of [...capPts].reverse()) cap.lineTo(p.x, p.y + 0.22); cap.lineTo(capPts[0].x + 0.12, capPts[0].y + 0.22);
  at(extrude(cap, 1.2, { bevel: 0.02 }), GX, PF + 1.05, tileM);

  // ---------------------------------------------------------------- the red gate: two plank leaves with raised panels, iron straps and studs, a fan light above
  const GY = PF + 0.5, red = mat(gateMap.map, 0.75); red.normalMap = gateMap.normal;
  const frameM = K.mat([0.5, 0.14, 0.11], 0.7), iron = K.mat([0.24, 0.18, 0.17], 0.5, { metal: 0.4 });
  for (const s of [-1, 1]) { const x0 = GX + (s < 0 ? -DOOR_W / 2 : 0.01), x1 = GX + (s < 0 ? -0.01 : DOOR_W / 2);
    K.box([x0, GY, 0], [x1, GY + 0.12, DOOR_H], red, { r: 0.015 });
    for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) { const px = x0 + 0.12 + i * (x1 - x0 - 0.24) / 2, pz = 0.25 + j * 1.05;
      K.box([px + 0.04, GY - 0.05, pz], [px + (x1 - x0 - 0.24) / 2 - 0.04, GY, pz + 0.9], frameM, { r: 0.02 }); }
    for (const z of [0.55, 1.75, 2.95]) { K.box([x0 + 0.03, GY - 0.07, z - 0.04], [x1 - 0.03, GY - 0.04, z + 0.04], iron, { r: 0.01 });
      for (let k = 0; k < 4; k++) K.sphere([x0 + 0.12 + k * (x1 - x0 - 0.24) / 3, GY - 0.08, z], 0.03, iron, { seg: 8 }); }
    K.box([GX + s * 0.02 - 0.015, GY - 0.1, 1.45], [GX + s * 0.02 + 0.015, GY - 0.06, 1.7], iron, { r: 0.005 }); }
  K.card([GX, GY + 0.2, DOOR_H + 0.26], DOOR_W, 0.6, fan, { rough: 0.9 });
  for (let k = -4; k <= 4; k++) K.cyl([GX + k * 0.28, GY - 0.02, DOOR_H + 0.25], 0.015, 0.52, iron, { seg: 8 });

  // ---------------------------------------------------------------- the arena's upper tier curving away behind the wall, a tiled roof on it
  const RC = [GX, 31.5], RR = 26;
  K.cyl([RC[0], RC[1], 4.0], RR, 8.0, mat(tier, 0.9), { open: true, seg: 96 });
  K.cyl([RC[0], RC[1], 8.25], RR + 0.5, 0.5, K.mat([0.66, 0.34, 0.22], 0.8), { open: true, seg: 96, r2: RR - 2.5 });

  // ---------------------------------------------------------------- practicals: two iron lanterns by the gate, two floodlights on the crown
  const [lan1, lan2, fl1, fl2] = c.place.practicals;
  for (const [x, y, z] of [lan1, lan2]) {
    K.box([x - 0.03, y - 0.05, z + 0.25], [x + 0.03, PF, z + 0.3], iron, { r: 0.005 });
    K.cyl([x, y, z + 0.22], 0.15, 0.08, iron, { r2: 0.04, seg: 8 });
    for (const [dx, dy] of [[-0.1, -0.1], [0.1, -0.1], [-0.1, 0.1], [0.1, 0.1]]) K.box([x + dx - 0.01, y + dy - 0.01, z - 0.18], [x + dx + 0.01, y + dy + 0.01, z + 0.18], iron, { r: 0 });
    K.cyl([x, y, z - 0.2], 0.12, 0.05, iron, { seg: 8 });
    c.practical('bulb', [x, y, z], [1.0, 0.78, 0.45]); }
  for (const [x, y, z] of [fl1, fl2]) {
    K.cyl([x, y + 0.3, (5.7 + z) / 2], 0.045, z - 5.7, iron, { seg: 10 });
    K.box([x - 0.25, y - 0.05, z - 0.2], [x + 0.25, y + 0.3, z + 0.2], iron, { r: 0.03 });
    c.practical('bulb', [x, y - 0.08, z], [1.0, 0.92, 0.75]); }
  // the light promise's lamp: an unlit iron lantern hung over the name board
  { const [x, y, z] = c.place.lightAt; K.box([x - 0.02, y - 0.02, z + 0.2], [x + 0.02, PF, z + 0.24], iron, { r: 0 }); K.cyl([x, y, z + 0.15], 0.13, 0.08, iron, { r2: 0.04, seg: 8 }); K.cyl([x, y, z - 0.12], 0.1, 0.04, iron, { seg: 8 }); }

  // ---------------------------------------------------------------- dressing: orange trees in tubs, a bench, bollards and the village sky
  for (const x of [-8.6, 11.6]) { c.piece('pot', [x, 3.9, 0], 0, { c: [0.72, 0.36, 0.22], s: 1.4 }); c.piece('tree', [x, 3.9, 0.5], r() * 360, { s: 0.9 }); }
  c.put('street/bench', [-5.3, 4.3, 0], 0); c.put('street/bench', [8.3, 4.3, 0], 0);
  for (const x of [GX - 2.2, GX + 2.2]) c.piece('bollard', [x, 3.4, 0], 0, {});
  K.skyDome({ zenith: '#4a74ae', mid: '#6d8fb3', horizon: '#dfe6e6', clouds: 10, seed: 19, r: 300 });
}
