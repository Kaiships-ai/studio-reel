import { settle } from '../craft/index.js';
import { tablecloth } from './tablecloth.js';

const make = f => k => { f(k.g); settle(k.g); };
export const BULLS = {
  'bulls/tablecloth': { size: [1.4, 0.2, 1.47], make: make(tablecloth) },
};
