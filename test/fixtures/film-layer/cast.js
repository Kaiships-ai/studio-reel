// A film's own layer in the shape hm-ep01's shared cast module has: it loads the kit's costume modules itself, wraps
// HOOKS.costume, and draws on the cast entries its MASK names (o.name)
import * as THREE from 'three';
import { HOOKS } from '../../../styles/stick-man/engine/play.js';
import '../../../styles/stick-man/kit/cast/costume.js';
import '../../../styles/stick-man/kit/cast/hoodie.js';

export const MASK = { kip: true };
export const calls = [];
const prev = HOOKS.costume;
HOOKS.costume = (S, list, o) => {
  prev(S, list, o);
  calls.push({ name: o?.name, list: [...list], worn: S.wardrobe?.items ?? null, group: o?.group ?? null });
  if (MASK[o?.name]) { const m = new THREE.Mesh(new THREE.SphereGeometry(0.05), new THREE.MeshBasicMaterial()); m.name = 'film-mask'; S.parts.head.parent.add(m); }
};
