import { press, edit, snap, check } from '../helpers.mjs';
import { diffBuf, floorCheck } from '../pure.mjs';

const MAX = 4;
const unit = p => { const g = p.split('/'); return (g[2] === 'edit' ? g.slice(0, 4) : g.slice(0, 3)).join('/'); };

export default {
  id: 'E2', o: { at: 780, runs: 3, profile: 'warm', tab: 'Camera' },
  body: async s => {
    if (await s.page.evaluate(() => !!document.querySelector('[data-a="mode-camera"]'))) await press(s, { a: 'mode-camera' });
    await press(s, { a: 'key' });
    const r1 = await edit(s, { sel: '[data-a="size"]:not(.on)' }, { rest: true });
    const r2 = await edit(s, { sel: '[data-a="size"]:not(.on)' }, { rest: true }), shown = (await snap(s, 'here', { asIs: true, name: 'afterEdit' })).photos[0];   // kit fix: the picture is taken after the LAST edit (it was after chip 1, compared with the state after chip 2)
    for (const [i, r] of [r1, r2].entries()) {
      check(s, { name: `size chip ${i + 1}: studio edit time`, measured: { ms: r.edit.ms, shownMs: r.edit.shownMs, parked: r.parked }, bar: `<= ${MAX} ms`, source: 'spec', ok: r.edit.ms <= MAX });
      const units = [...new Set(r.film.map(c => unit(c.path)))];
      check(s, { name: `size chip ${i + 1}: film.json changes only the selected key`, measured: units, bar: 'one camera key', source: 'spec', ok: units.length === 1 });
    }
    const exact = (await snap(s, [shown.f], { reseek: true, name: 'exactAfterSeek' })).photos[0], d = diffBuf(shown.buf, exact.buf, shown.w);
    const fl = floorCheck(s.floor, shown.f, 'warmWarm', d), limit = s.floor?.frames?.[shown.f] ? fl.ok : d.px === 0;
    check(s, { name: 'figures posed right: picture after the edit equals the exact picture after a seek away and back', measured: { px: d.px, max: d.max }, bar: s.floor?.frames?.[shown.f] ? fl.bar : '0 px', source: 'tester choice', ok: limit });
  },
};
