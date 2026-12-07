import { edit, snap, jump, check } from '../helpers.mjs';
import { diffBuf } from '../pure.mjs';
import { wordAt } from '../probes.mjs';

const FRAMES = [780, 800, 820], KINDS = ['dust', 'smoke'], MAX = 200, LAG = 3;

export default {
  id: 'E9', o: { at: 780, runs: 6, profile: 'warm', tab: 'Effects' },
  body: async (s, run) => {
    const f = FRAMES[Math.ceil(run / 2) - 1];   // kit fix: a reopen after the first effect never filled the cache (cachedMs null, cacher never ran); each kind now gets its own run on its own clone: runs 1-2 f780 dust/smoke, 3-4 f800, 5-6 f820
    for (const kind of [KINDS[(run - 1) % 2]]) {
      await jump(s, f);
      const word = await wordAt(s, f), W = word.start, PF = [W - 1, W + 3, f + 8], pre = (await snap(s, PF, { name: 'before' })).photos, before = pre[2];
      await jump(s, f);
      const r = await edit(s, { a: 'fxadd', v: kind }, { clock: true, rest: true });
      const added = r.film.filter(c => c.op === 'add' && /\/effects\/[^/]+$/.test(c.path)), at = added.map(c => c.to?.f ?? c.to?.from ?? null);   // the studio reads an effect time from f, else from
      const post = (await snap(s, PF, { name: 'after' })).photos, after = post[2], d = diffBuf(before.buf, after.buf, before.w), dBefore = diffBuf(pre[0].buf, post[0].buf, before.w), dWord = diffBuf(pre[1].buf, post[1].buf, before.w);
      check(s, { name: `+${kind} at f${f}: picture changes`, measured: { pxMs: r.pxMs, editMs: r.edit.ms, shownMs: r.edit.shownMs, parked: r.parked }, bar: `<= ${MAX} ms from the pointer up`, source: 'spec', ok: r.pxMs != null && r.pxMs <= MAX });
      check(s, { name: `+${kind} at f${f}: studio edit time`, measured: r.edit.ms, bar: `<= ${MAX} ms`, source: 'spec', ok: r.edit.ms <= MAX });
      check(s, { name: `+${kind} at f${f}: effect starts at the word`, measured: { word: word.start, effect: at, added: added.map(c => `${c.path} ${JSON.stringify(c.to).slice(0, 140)}`) }, bar: `one effect, within ${LAG} frames of the word start`, source: 'spec', ok: at.length === 1 && (at[0] == null ? kind === 'smoke' : Math.abs(at[0] - word.start) <= LAG) });   // smoke: no f/from in film.json (auto): the picture check below judges it
      check(s, { name: `+${kind} at f${f}: picture shows it at word+3 and not before the word (f${W + 3} changed, f${W - 1} same)`, measured: { [`f${W - 1}`]: dBefore.px, [`f${W + 3}`]: dWord.px, bboxWord: dWord.bbox }, bar: `f${W + 3} > 0 px changed, f${W - 1} <= 100 px changed (tester choice: the studio's own noise is 39 px)`, source: kind === 'smoke' ? 'spec (word + <= 3 frames; smoke has no f in film.json, so judged on the picture; 0 px is a tester choice)' : 'tester choice', ok: dWord.px > 0 && dBefore.px <= 100 });
      check(s, { name: `+${kind} at f${f}: visible 8 frames later`, measured: { px: d.px, bbox: d.bbox }, bar: '> 0 px changed', source: 'tester choice', ok: d.px > 0 });
    }
  },
};
