// The "Freeze Time" film's props (sp-experiment 02/12): an empty autumn city street where time stopped. One version per
// prop, the one Kai picked in the blind set and station 5 accepted (the pantry's freeze-time rows): the pocket watch,
// bistro chair and doormat from the CODE path, the bicycle from the free path. Same contract as built.js BUILT (Blender
// metres, origin bottom centre, front to -y, size held by the catalog test); built.js spreads FREEZE into BUILT.
import { settle } from '../craft/index.js';
import { pocketWatch } from './pocket-watch.js';
import { CHAIR } from './bistro-chair.js';
import { BICYCLE } from './bicycle.js';
import { DOORMAT } from './doormat.js';

const make = f => k => { f(k.g); settle(k.g); };
export const FREEZE = {
  'freeze/pocket-watch': { size: [0.088, 0.102, 0.0155], make: make(pocketWatch) },
  ...CHAIR, ...BICYCLE, ...DOORMAT,
};
