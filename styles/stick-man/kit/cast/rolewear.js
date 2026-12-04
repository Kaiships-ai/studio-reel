import { SPECS } from '#engine/play.js';
import { sunHat } from './extras.js';

export const ROLE_SPECS = {
  FARMER: { name: 'Farmer', shirt: [0.80, 0.22, 0.18], girth: 1.18, hair: [sunHat([0.93, 0.80, 0.42], [0.45, 0.25, 0.12], 4)],
    clothes: [{ vest: [0.26, 0.42, 0.72], check: [0.20, 0.30, 0.55], strap: null }, { kerchief: [0.85, 0.15, 0.12] }] },
};
Object.assign(SPECS, ROLE_SPECS);
