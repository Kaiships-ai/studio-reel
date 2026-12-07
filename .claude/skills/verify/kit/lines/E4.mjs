import { edit, check, filmNow } from '../helpers.mjs';
import { wordAt, actAt, chips } from '../probes.mjs';

const MAX = 1000;

export default {
  id: 'E4', o: { at: 780, runs: 3, profile: 'warm', tab: 'People' },
  body: async (s, run) => {
    const word = await wordAt(s, s.at), act = actAt(filmNow(s), s.at), c = await chips(s, 'p-act');
    const r = await edit(s, { a: 'p-act', nth: (run - 1) % c.all.length }, { clock: true });
    check(s, { name: `acting chip ${(run - 1) % c.all.length} at word ${word.start}-${word.end}: picture changes`, measured: r.pxMs, bar: `<= ${MAX} ms from the pointer up`, source: 'spec', ok: r.pxMs != null && r.pxMs <= MAX });
    check(s, { name: 'studio edit time', measured: r.edit.ms, bar: `<= ${MAX} ms`, source: 'spec', ok: r.edit.ms <= MAX });
    check(s, { name: 'film.json: exactly one entry changed, inside the act under the playhead', measured: r.film.map(x => `${x.op} ${x.path}`), bar: `one change under ${act.label}/`, source: 'spec', ok: r.film.length === 1 && r.film[0].path.startsWith(`${act.label}/`) });
    check(s, { name: 'array warnings (an array matched by index)', measured: r.warnings, bar: 'info', source: 'tester choice', ok: true });
  },
};
