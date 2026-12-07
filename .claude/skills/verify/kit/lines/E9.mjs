import { edit, snap, jump, check } from '../helpers.mjs';
import { diffBuf } from '../pure.mjs';
import { wordAt } from '../probes.mjs';

const FRAMES = [780, 800, 820], KINDS = ['dust', 'smoke'], MAX = 200, LAG = 3;

export default {
  id: 'E9', o: { at: 780, runs: 3, profile: 'warm', tab: 'Effects' },
  body: async (s, run) => {
    const f = FRAMES[run - 1];
    for (const [i, kind] of KINDS.entries()) {
      if (i) await s.reset();
      await jump(s, f);
      const word = await wordAt(s, f), before = (await snap(s, [f + 8])).photos[0];
      await jump(s, f);
      const r = await edit(s, { a: 'fxadd', v: kind }, { clock: true });
      const added = r.film.filter(c => c.op === 'add' && /\/effects\/[^/]+$/.test(c.path)), at = added.map(c => c.to?.f ?? c.to?.from ?? null);   // the studio reads an effect time from f, else from
      const after = (await snap(s, [f + 8])).photos[0], d = diffBuf(before.buf, after.buf, before.w);
      check(s, { name: `+${kind} at f${f}: picture changes`, measured: { pxMs: r.pxMs, editMs: r.edit.ms, shownMs: r.edit.shownMs }, bar: `<= ${MAX} ms from the pointer up`, source: 'spec', ok: r.pxMs != null && r.pxMs <= MAX });
      check(s, { name: `+${kind} at f${f}: studio edit time`, measured: r.edit.ms, bar: `<= ${MAX} ms`, source: 'spec', ok: r.edit.ms <= MAX });
      check(s, { name: `+${kind} at f${f}: effect starts at the word`, measured: { word: word.start, effect: at, added: added.map(c => `${c.path} ${JSON.stringify(c.to).slice(0, 140)}`) }, bar: `one effect, within ${LAG} frames of the word start`, source: 'spec', ok: at.length === 1 && Math.abs(at[0] - word.start) <= LAG });
      check(s, { name: `+${kind} at f${f}: visible 8 frames later`, measured: { px: d.px, bbox: d.bbox }, bar: '> 0 px changed', source: 'tester choice', ok: d.px > 0 });
    }
  },
};
