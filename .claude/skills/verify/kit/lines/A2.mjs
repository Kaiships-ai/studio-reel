import { press, edit, snap, check } from '../helpers.mjs';
import { diffBuf, floorCheck } from '../pure.mjs';

const FRAMES = [780, 744, 1054];
const EDITS = [['People', 'p-outfit', 'sweater:navy'], ['Light', 'light', 'sunset'], ['Things', 't-swap', 'cloth_you|bulls/capote']];

export default {
  id: 'A2', o: { at: 780, runs: 1, profile: 'warm', tab: 'People', pick: 'you' },
  body: async s => {
    const floor = s.needFloor();
    for (const [tab, a, v] of EDITS) { await press(s, { sel: `[data-tab="${tab}"]` }); await edit(s, { a, v }); }
    const edited = (await snap(s, FRAMES, { name: 'edited' })).photos;
    const fresh = await s.fresh(), open = (await snap(fresh, FRAMES, { name: 'fresh' })).photos;
    FRAMES.forEach((f, i) => {
      const d = diffBuf(edited[i].buf, open[i].buf, edited[i].w), fl = floorCheck(floor, f, 'warmFresh', d);
      check(s, { name: `edited f${f} vs fresh open`, measured: { px: d.px, max: d.max, bbox: d.bbox }, bar: `0 px; judged ${fl.bar}`, source: 'spec', ok: fl.ok });
    });
  },
};
