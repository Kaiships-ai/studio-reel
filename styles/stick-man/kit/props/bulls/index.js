import { settle } from '../craft/index.js';
import { tablecloth, tableclothCloth } from './tablecloth.js';
import { capote, capoteCloth } from './capote.js';
import { muleta, muletaCloth } from './muleta.js';

const make = f => k => { f(k.g); settle(k.g); };
export const BULLS = {
  'bulls/tablecloth': { size: [1.4, 0.2, 1.47], make: make(tablecloth), cloth: tableclothCloth },
  'bulls/capote': { size: [1.22, 0.18, 1.11], make: make(capote), cloth: capoteCloth },
  'bulls/muleta': { size: [0.92, 0.12, 0.75], make: make(muleta), cloth: muletaCloth },
};
