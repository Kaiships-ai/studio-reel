// The palace hall (p1q all-out lane A2, 02/12): rick's great hall dressed from the kit's hall props (kit/props/hall/) on any
// hall whose long axis runs along y. Down both sides an arcade: stone columns, a round arch over each bay, the upper wall in
// cut stone with a red banner over each arch; behind the arcade the side walls in cut stone, a lit lattice window in each bay
// and a wall torch on every column's aisle face; candelabra along the aisle, an optional brazier, a rose window over the far
// end. Blender metres (x right, y into the set, z up); every piece is a catalog prop, so it keeps its painted look and size.
//   palaceHall(K, { x: 5.2, y0: -10, y1: 10, bay: 4, wallX: 9.1 }) -> { flames, lamps, groups }
// wallY: the side walls' own y range (default the arcade's), window(side, y): whether that bay gets a window, rose: [x, y, z, scale]
// flames: the flame meshes (a film flickers them), lamps: where a film may hang its point lights (torches, candles, brazier).
import { B } from './kit.js';
import { builtGroup } from '../props/built.js';
import * as THREE from 'three';
import { glowCards, flames as flamesOf, collapsedPalace } from '../props/hall/props.js';
import { settle } from '../props/hall/lib.js';

const DEG = Math.PI / 180;
// a kit hall prop at Blender [x, y, z], its front (-y) turned by yaw degrees about z, scaled by s
export function put(K, name, at, { yaw = 0, s = 1, parent = K.root } = {}) {
  const g = builtGroup(name); g.position.copy(B(...at)); g.rotation.y = yaw * DEG; g.scale.setScalar(s); parent.add(g); return g;
}

export function palaceHall(K, { x = 5.2, y0 = -10, y1 = 10, bay = 4, wallX = 9.1, h = 12, walls = true, windows = true, torches = true, banners = true,
  candles = null, brazier = null, rose = null, sides = [-1, 1], wallY = null, window: win = () => true, parent = K.root } = {}) {
  const groups = [], lamps = [], s = bay / 4, add = (n, at, o) => { const g = put(K, n, at, { parent, ...o }); groups.push(g); return g; };
  const COL_H = 4.6 * s, ARC_H = 2.84 * s;
  for (const sx of sides) {
    const face = sx < 0 ? 90 : -90;   // the aisle side: a left piece looks +x, a right one -x
    for (let y = y0; y <= y1 + 1e-6; y += bay) {
      add('hall/column', [sx * x, y, 0], { s });
      if (torches) { add('hall/torch', [sx * (x - 0.42 * s), y, 2.4 * s], { yaw: face, s: s * 1.3 }); lamps.push({ at: [sx * (x - 0.8 * s), y, 3.0 * s], kind: 'torch' }); }
    }
    for (let y = y0 + bay / 2; y < y1; y += bay) {
      add('hall/arcade', [sx * x, y, COL_H], { yaw: face, s });
      if (banners) add('hall/banner', [sx * (x - 0.35 * s), y, COL_H + ARC_H + 0.15], { yaw: face, s: s * 0.95 });
      if (windows && win(sx, y)) add('hall/lattice-window', [sx * (wallX - 0.05), y, 1.4 * s], { yaw: face, s: s * 1.35 });
    }
    const [wy0, wy1] = wallY || [y0, y1];
    if (walls) for (let y = wy0 + bay / 2; y < wy1; y += bay) for (let z = 0; z < h; z += 4.5 * s) add('hall/stone-wall', [sx * (wallX + 0.25 * s), y, z], { yaw: face, s });
    if (walls) for (let z = COL_H + ARC_H; z < h; z += 4.5 * s) for (let y = y0 + bay / 2; y < y1; y += bay) add('hall/stone-wall', [sx * (x + 0.1 * s), y, z], { yaw: face, s });   // the upper wall over the arcade
  }
  for (const [cx, cy] of candles || []) { add('hall/candelabrum', [cx, cy, 0]); lamps.push({ at: [cx, cy, 2.0], kind: 'candle' }); }
  if (brazier) { add('hall/brazier', [brazier[0], brazier[1], 0], { s: brazier[2] ?? 1 }); lamps.push({ at: [brazier[0], brazier[1], 1.4], kind: 'fire' }); }
  if (rose) add('hall/rose-window', [rose[0], rose[1], rose[2]], { yaw: 0, s: rose[3] ?? 1.3 });
  const flames = []; for (const g of groups) { glowCards(g); flames.push(...flamesOf(g)); }
  return { flames, lamps, groups };
}

// a ruined palace for a skyline (27 x 12 x 17 m, too big for the prop catalog): a broken curtain wall, three snapped towers,
// the keep's open shell, a fallen cone roof, rubble at their feet; at Blender [x, y, z], front to -y turned by yaw, scaled by s
export function ruinedPalace(K, at, { yaw = 0, s = 1, parent = K.root } = {}) {
  const g = new THREE.Group(); collapsedPalace(g); settle(g); g.name = 'hall/collapsed-palace';
  g.position.copy(B(...at)); g.rotation.y = yaw * DEG; g.scale.setScalar(s); parent.add(g); return g;
}
