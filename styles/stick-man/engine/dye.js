// Live dye: recolour a figure made by makeStick, the `dye` key of a reel (engine/play.js).
// dye(S, k): k 0..1. Head and hair go red first (k 0..0.5), then the torso (0.3..0.8), then limbs (0.6..1.0).
// Works on the figure's own toon materials; limbs get their own material the first time (the ink one is shared).
import { lin, INK_RGB } from './look.js';

const DYE_TINT = [1.0, 0.10, 0.09], LIMB_RED = [0.36, 0.01, 0.02];
const ease = x => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };
export function dye(S, k) {
  let D = S.root.userData.dye;
  if (!D) {
    D = S.root.userData.dye = { head: [], torso: [], limbs: [] };
    const headGroup = S.parts.head.parent, seen = new Set();
    S.root.traverse(o => {
      if (!o.isMesh || !o.material?.userData?.toon || seen.has(o.material)) return;
      seen.add(o.material);
      let p = o, inHead = false; while (p) { if (p === headGroup) { inHead = true; break; } p = p.parent; }
      (inHead ? D.head : D.torso).push({ m: o.material, c0: o.material.color.clone() });
    });
    const ink = lin(...INK_RGB);
    for (const o of S.root.children) {
      if (!o.isMesh || !o.material?.isMeshBasicMaterial || o.material.transparent || !o.material.color.equals(ink)) continue;
      if (!D.limbMat) D.limbMat = o.material.clone();
      o.material = D.limbMat;
    }
  }
  const tint = (list, kk) => { for (const e of list) e.m.color.setRGB(e.c0.r * (1 + (DYE_TINT[0] - 1) * kk), e.c0.g * (1 + (DYE_TINT[1] - 1) * kk), e.c0.b * (1 + (DYE_TINT[2] - 1) * kk)); };
  tint(D.head, ease(k / 0.5)); tint(D.torso, ease((k - 0.3) / 0.5));
  if (D.limbMat) D.limbMat.color.copy(lin(...INK_RGB)).lerp(lin(...LIMB_RED), ease((k - 0.6) / 0.4));
  return S;
}
