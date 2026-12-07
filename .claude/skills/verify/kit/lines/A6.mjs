import { edit, check, filmNow } from '../helpers.mjs';
import { watchCards, cardsAfter, actAt, picState } from '../probes.mjs';

const MAX = 1000, WATCH = 8000;

export default {
  id: 'A6', o: { at: 780, runs: 3, profile: 'warm', tab: 'Light' },
  body: async s => {
    const act = actAt(filmNow(s), s.at), pics0 = picState(s);
    await watchCards(s);
    await edit(s, { a: 'light', v: 'night' });
    const w = await cardsAfter(s, WATCH), pics1 = picState(s);
    const inAct = w.spans.map((_, i) => i).filter(i => w.spans[i][0] < act.frames[1] && w.spans[i][1] > act.frames[0]);
    const under = w.spans.findIndex(sp => sp[0] <= s.at && s.at < sp[1]), ch = w.changed;
    const others = Object.keys(ch).map(Number).filter(i => !inAct.includes(i)), slow = inAct.filter(i => ch[i] == null || ch[i] > MAX);
    const first = under < 0 || (ch[under] != null && inAct.every(i => ch[i] == null || ch[under] <= ch[i]));
    const files = Object.keys({ ...pics0, ...pics1 }).filter(f => pics0[f] !== pics1[f]);
    check(s, { name: `cards of ${act.label} (${inAct.join(',')}) change`, measured: Object.fromEntries(inAct.map(i => [i, ch[i] ?? null])), bar: `each <= ${MAX} ms`, source: 'spec', ok: slow.length === 0 });
    check(s, { name: 'other cards keep the same image', measured: others, bar: 'none changed', source: 'spec', ok: others.length === 0 });
    check(s, { name: 'the card under the playhead changes first', measured: { under, ms: ch[under] ?? null }, bar: 'first of the act', source: 'tester choice', ok: first });
    check(s, { name: 'card picture files that changed', measured: files.slice(0, 12), bar: 'info', source: 'tester choice', ok: true });
  },
};
