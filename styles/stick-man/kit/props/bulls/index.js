import { settle } from '../craft/index.js';
import { tablecloth } from './tablecloth.js';
import { capote } from './capote.js';
import { muleta } from './muleta.js';

const make = f => k => { f(k.g); settle(k.g); };
export const BULLS = {
  'bulls/tablecloth': { size: [1.4, 0.2, 1.47], make: make(tablecloth) },
  'bulls/capote': { size: [1.22, 0.18, 1.11], make: make(capote) },
  'bulls/muleta': { size: [0.92, 0.12, 0.75], make: make(muleta) },
};
