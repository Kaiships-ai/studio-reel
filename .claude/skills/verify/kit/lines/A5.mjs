import { press, edit, check, filmNow } from '../helpers.mjs';
import { filmDiff } from '../pure.mjs';
import { memory, chips, actAt } from '../probes.mjs';

async function cycle(s, tab, a, count) {
  await press(s, { sel: `[data-tab="${tab}"]` });
  const c = await chips(s, a);
  if (c.on == null) return 0;
  const seq = [...c.all.filter(v => v !== c.on).slice(0, count - 1), c.on];
  for (const v of seq) await edit(s, { a, v });
  return seq.length;
}
async function fxPair(s, kind) {
  await press(s, { sel: '[data-tab="Effects"]' });
  const act = actAt(filmNow(s), s.at), keys = () => Object.keys(filmNow(s).acts[act.index].effects ?? {});
  const k0 = keys(); await edit(s, { a: 'fxadd', v: kind });
  const added = keys().filter(k => !k0.includes(k)); await edit(s, { a: 'fxdel', v: added[0] });
  return 2;
}

export default {
  id: 'A5', o: { at: 780, runs: 1, profile: 'warm', tab: 'People', pick: 'you' },
  body: async s => {
    const before = await memory(s);
    let n = 0;
    n += await cycle(s, 'People', 'p-outfit', 4); n += await cycle(s, 'Light', 'light', 4); n += await cycle(s, 'Place', 'place', 3);
    n += await fxPair(s, 'dust'); n += await fxPair(s, 'smoke'); n += await cycle(s, 'People', 'p-outfit', 3); n += await fxPair(s, 'dust');
    const after = await memory(s), back = filmDiff(JSON.parse(s.pristine.toString()), filmNow(s));
    check(s, { name: 'edits made', measured: n, bar: '20', source: 'spec', ok: n === 20 });
    check(s, { name: 'film.json is back to the start', measured: back.map(c => `${c.op} ${c.path}`).slice(0, 6), bar: 'no difference', source: 'tester choice', ok: back.length === 0 });
    check(s, { name: 'GPU memory after is not higher than before', measured: { before, after }, bar: 'geometries and textures <= start', source: 'spec', ok: after.geometries <= before.geometries && after.textures <= before.textures });
  },
};
