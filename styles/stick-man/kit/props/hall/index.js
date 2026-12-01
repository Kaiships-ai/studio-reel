// The hall props (p1q all-out lane A2, 02/12): rick's palace hall, its seismoscope jar with the toads round it, the feast,
// the camp pot, the jar's insides and the ruined palace, in the kit's hand-painted look. Same contract as built.js BUILT
// (Blender metres, origin bottom centre, front to -y, size held by the catalog test, <= 6000 triangles); built.js spreads
// HALL into BUILT. Sculpted pieces: sculpt.js; turned, cut and hung pieces: props.js; shared tools: lib.js, paint.js.
import { settle } from './lib.js';
import { frog, roast, statue, rubble } from './sculpt.js';
import * as P from './props.js';

const make = f => k => { f(k.g); settle(k.g); };
export const HALL = {
  'hall/frog': { size: [0.45, 0.34, 0.41], make: make(frog) },
  'hall/jar': { size: [1.96, 1.96, 2.45], make: make(P.jar) },
  'hall/column': { size: [1.24, 1.24, 4.6], make: make(P.column) },
  'hall/arcade': { size: [4.1, 0.84, 2.82], make: make(P.arcade) },
  'hall/stone-wall': { size: [4.0, 0.8, 4.5], make: make(P.stoneWall) },
  'hall/lattice-window': { size: [1.66, 0.42, 2.64], make: make(P.latticeWindow) },
  'hall/rose-window': { size: [2.46, 0.36, 2.46], make: make(P.roseWindow) },
  'hall/door': { size: [2.62, 0.46, 3.64], make: make(P.door) },
  'hall/curtain': { size: [1.9, 0.28, 4.45], make: make(P.curtain) },
  'hall/banner': { size: [1.35, 0.14, 3.09], make: make(P.banner) },
  'hall/wall-hanging': { size: [3.2, 0.23, 3.73], make: make(P.wallHanging) },
  'hall/carpet': { size: [2.4, 6.0, 0.02], make: make(P.carpet) },
  'hall/candelabrum': { size: [0.7, 0.67, 1.89], make: make(P.candelabrum) },
  'hall/torch': { size: [0.15, 0.36, 0.73], wall: true, make: make(P.torch) },
  'hall/brazier': { size: [0.82, 0.82, 1.1], make: make(P.brazier) },
  'hall/long-table': { size: [1.1, 6.0, 0.77], make: make(P.longTable) },
  'hall/roast': { size: [0.47, 0.47, 0.2], make: make(roast) },
  'hall/wine-bowl': { size: [0.21, 0.21, 0.085], make: make(P.wineBowl) },
  'hall/cooking-pot': { size: [0.38, 0.38, 0.48], make: make(P.cookingPot) },
  'hall/pendulum': { size: [0.6, 0.6, 1.52], make: make(P.pendulum) },
  'hall/iron-rod': { size: [0.09, 0.06, 0.93], make: make(P.ironRod) },
  'hall/ball': { size: [0.09, 0.09, 0.09], make: make(P.ball) },
  'hall/statue': { size: [1.0, 1.4, 2.3], make: make(statue) },
  'hall/debris': { size: [2.9, 1.96, 1.0], make: k => { rubble(k.g, { tris: 640 }); k.g.children[0].rotation.y = Math.PI; settle(k.g); } },   // turned: its busier side to the front
};
