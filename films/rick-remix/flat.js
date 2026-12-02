// FLAT:1 (integrator, p1q all-out item 7): an opt-in flat-2D look made only from the kit's own look options, to show Kai
// the film-wide look question in pictures. Off: nothing here runs.
//   materials: every set and prop surface on the kit's two-step cel ramp (toonify soft 0, no sheen), the gold included
//   stage: a heavier ink line, no light shafts, no hot bloom, less lens blur (createStage options through the act's look)
import { toonify, SET_LOOK } from '/styles/stick-man/engine/look.js';

const QS = new URLSearchParams(globalThis.location?.search || '');
export const FLAT = (QS.get('try') || '').split(',').map(x => x.split(':')).find(([k]) => k === 'FLAT')?.[1] || globalThis.RR_FLAT || null;
export const FLAT_LOOK = { ink: 3.2, shafts: 0, hot: 0, bloom: 0.35, dofK: 0.15 };

export function flatten(root) {
  root.traverse(x => {
    if (!x.isMesh) return; for (let p = x; p; p = p.parent) if (p.userData.stick) return;   // the people keep their own cel look
    for (const m of [].concat(x.material || [])) {
      if (!m.isMeshStandardMaterial) continue;
      if (m.userData.toon) { m.userData.toon.uSoft.value = 0; m.userData.toon.uSheen.value = 0; continue; }
      m.userData.noToon = false; m.userData.pbr = false; m.metalness = Math.min(m.metalness, 0.2);
      toonify(m, { ...SET_LOOK, soft: 0, sheen: 0 });
    }
  });
}
