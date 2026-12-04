import * as THREE from 'three';
import { BUILD } from './handprops.js';
import { resolveProp } from '#kit/props/catalog.js';
import { builtGroup } from '#kit/props/built.js';
import { ASSETS, loadGlb, toonFrom } from '#kit/sets/glb.js';

export const heldKind = name => 'pantry_' + name.replace(/[^A-Za-z0-9]/g, '_');

export const FLAT = 0.25, TOP_IN = 0.03;
export function gripOf(box) {
  const c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3());
  if (Math.min(d.x, d.z) < FLAT * Math.max(d.x, d.y, d.z)) c.y = box.max.y - TOP_IN;
  return c;
}
function centred(make) {
  const c = gripOf(new THREE.Box3().setFromObject(make()));
  return () => { const g = new THREE.Group(), inner = make(); inner.position.sub(c); g.add(inner); g.userData = { mode: 'up', grip: [0, 0, 0] }; return g; };
}

export async function holdable(names) {
  for (const name of names) {
    const kind = heldKind(name);
    if (BUILD[kind]) continue;
    const r = resolveProp(name);
    if (r.source === 'code') { BUILD[kind] = centred(() => builtGroup(name)); continue; }
    const src = await loadGlb(`${ASSETS}/props/${name}.glb`);
    BUILD[kind] = centred(() => { const g = src.clone(true); g.traverse(m => { if (m.isMesh) { m.material = toonFrom(m.material); m.castShadow = true; } }); return g; });
  }
}
