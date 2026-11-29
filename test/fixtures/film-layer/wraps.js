// hm-ep01's wrappers over its cast module, innermost first: the hood lock (set/cast-r2.js), ?mask (by the cast entry's
// o.name), ?hoodmask and s4/hood.js. Each takes the meshes that appear while it calls prev whose material is a
// MeshStandardMaterial (the hoodie's cloth among them) and patches their shader and its program cache key
import { HOOKS } from '../../../styles/stick-man/engine/play.js';
import './cast.js';

export const MASK = { you: true };
export const seen = [];
const wrap = (tag, pick = () => true) => {
  const prev = HOOKS.costume;
  HOOKS.costume = (S, list, o) => {
    const before = new Set(); S.root.traverse(m => before.add(m));
    prev(S, list, o);
    const fresh = []; S.root.traverse(m => { if (!before.has(m) && m.isMesh && m.material?.isMeshStandardMaterial) fresh.push(m); });
    if (pick(o)) for (const m of fresh) {
      const mat = m.material, was = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
      mat.onBeforeCompile = (sh, r) => { was.call(mat, sh, r); sh.fragmentShader = `// ${tag}\n${sh.fragmentShader}`; };
      mat.customProgramCacheKey = () => `${key()}|${tag}`;
    }
    seen.push({ tag, name: o?.name, fresh: fresh.length, patched: pick(o) });
  };
};
wrap('hood-lock'); wrap('mask', o => MASK[o?.name]); wrap('hoodmask'); wrap('hood');
