import fs from 'node:fs'; import path from 'node:path';
import { snap, check } from '../helpers.mjs';
import { diffBuf } from '../pure.mjs';

const FRAMES = [509, 510, 520, 609, 610, 744, 780, 1054, 1500];
const worse = (a, b) => ({ px: Math.max(a.px, b.px), max: Math.max(a.max, b.max) });

export default {
  id: 'control', o: { runs: 1, profile: 'warm', at: 780 },
  body: async s => {
    const one = await snap(s, [780]), again = await snap(s, [780]), w = one.photos[0].w;
    const d0 = diffBuf(one.photos[0].buf, again.photos[0].buf, w);
    check(s, { name: 'photo, then bones read, then photo: f780', measured: { px: d0.px, max: d0.max }, bar: '0 px', source: 'tester choice', ok: d0.px === 0 });
    const a = (await snap(s, FRAMES, { name: 'a' })).photos;
    await s.reset();
    const b = (await snap(s, FRAMES, { name: 'b' })).photos;
    const fresh = await s.fresh();
    const c = (await snap(fresh, FRAMES, { name: 'c' })).photos;
    const frames = {};
    FRAMES.forEach((f, i) => {
      const ab = diffBuf(a[i].buf, b[i].buf, w), ac = diffBuf(a[i].buf, c[i].buf, w), bc = diffBuf(b[i].buf, c[i].buf, w);
      frames[f] = { warmWarm: { px: ab.px, max: ab.max }, warmFresh: worse(ac, bc) };
      check(s, { name: `floor f${f}`, measured: frames[f], bar: 'info: these counts become the floor', source: 'tester choice', ok: ab.px >= 0 && ac.px >= 0 });
    });
    s.write('control.json', { head: s.head, when: new Date().toISOString(), size: [w, a[0].h], frames });
    fs.writeFileSync(path.join(s.runDir, 'floor.json'), JSON.stringify(frames, null, 1));
  },
};
