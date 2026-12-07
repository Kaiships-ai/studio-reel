import { canon } from '../engine/dirty.js';

const withoutEdit = c => { if (!c) return null; const { edit, ...r } = c; return r; };
const topOf = o => { const c = { ...o }; delete c.acts; return c; };
const actParts = A => ({ words: canon(A.words ?? null), cam: canon(withoutEdit(A.camera)), edit: canon(A.camera?.edit ?? null), rest: canon({ ...A, camera: withoutEdit(A.camera) }) });

export function diffExternal(N, FJ) {
  if (N.acts.length !== FJ.acts.length || canon(topOf(N)) !== canon(topOf(FJ))) return { reload: true };
  const edited = [], cams = [];
  for (let i = 0; i < N.acts.length; i++) {
    const n = actParts(N.acts[i]), o = actParts(FJ.acts[i]);
    if (n.words !== o.words || n.cam !== o.cam) return { reload: true };
    if (n.rest !== o.rest) edited.push(i);
    if (n.edit !== o.edit) cams.push(i);
  }
  return { reload: false, edited, cams };
}
