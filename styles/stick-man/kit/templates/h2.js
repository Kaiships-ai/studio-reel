// The street dressing of Hot Money Ep1 H2 V2.1 (the `set` layer) and the layer list of `oneline.mjs --template h2`. The light,
// framing and camera are the Ricks Clips look (looks/ricksclips.js); this file re-exports them for the films whose reel.js
// imports LOOKS from here.
export { LOOKS, FRAMING, SIDE, flight } from '../../looks/ricksclips.js';

export const LAYERS = ['light', 'frame', 'camera', 'set', 'world'];   // world: a place per beat (kit/templates/worlds.js), round 2

// street life near the action: [kind, x, y, yaw]; the far pavement is y 3.6-5.8, the far lawns from 5.8, the road |y| < 3.6.
// x is relative to the lead's start; nothing on the camera side (y < -1.2) so no camera stands in a prop; dress(x0, keep)
// leaves out every piece within 3.5 m along x of each keep point: the promised window and where the camera's line to it
// crosses the far pavement (a bus stop stood there in the pov proof and hid the window that lights).
const NEAR = [['bin', -3.2, 4.6, 0], ['planter', -1.6, 4.9, 0], ['newsbox', 0.6, 4.7, 0], ['hydrant', 2.4, 4.1, 0], ['bikerack', 4.2, 4.8, 0],
  ['bike', 4.3, 4.6, 0], ['busstop', 7.4, 4.9, 0], ['flowerbed', -5.6, 6.6, 0], ['cafetable', 10.6, 4.8, 0], ['planter', 12.4, 4.9, 0],
  ['bin', 14.2, 4.6, 0], ['bush', -7.8, 6.8, 0], ['bush', 9.0, 6.9, 0], ['crates', 16.0, 4.9, 0], ['manhole', 1.2, 1.2, 0], ['puddle', 5.6, -0.2, 0],
  ['puddle', -2.4, 1.6, 0], ['roadmark', 9.4, 0.6, 0], ['cone', 11.8, 2.6, 0], ['cone', 12.6, 2.9, 0], ['pigeons', 3.4, 2.2, 0]];
export function dress(x0 = 0, keep = []) { return NEAR.filter(([, x]) => keep.every(w => Math.abs(x0 + x - w) > 3.5)).map(([k, x, y, yaw]) => [k, +(x0 + x).toFixed(2), y, yaw, {}]); }   // {}: the piece's own colours
