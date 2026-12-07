import { edit, check } from '../helpers.mjs';

const PRESETS = ['sun', 'sunset', 'cool'], MAX = 200;

export default {
  id: 'E1', o: { at: 780, runs: 3, profile: 'warm', tab: 'Light' },
  body: async s => {
    for (const [i, v] of PRESETS.entries()) {
      if (i) await s.reset();
      const r = await edit(s, { a: 'light', v }, { clock: true, rest: true });
      check(s, { name: `Light ${v}: picture changes`, measured: { pxMs: r.pxMs, editMs: r.edit.ms, shownMs: r.edit.shownMs, parked: r.parked, warmMs: await s.page.evaluate(() => window.__studio.warmMs ?? null) }, bar: `<= ${MAX} ms from the pointer up`, source: 'spec', ok: r.pxMs != null && r.pxMs <= MAX });
      check(s, { name: `Light ${v}: studio edit time`, measured: r.edit.ms, bar: `<= ${MAX} ms`, source: 'spec', ok: r.edit.ms <= MAX });
      check(s, { name: `Light ${v}: no reload, not playing`, measured: { reloaded: r.reloaded, playing: r.playing }, bar: 'no reload, paused', source: 'spec', ok: !r.reloaded && !r.playing });
    }
  },
};
