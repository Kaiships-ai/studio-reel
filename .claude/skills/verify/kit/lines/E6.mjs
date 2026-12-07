import fs from 'node:fs';
import { edit, snap, jump, check } from '../helpers.mjs';
import { diffBuf } from '../pure.mjs';

const MOMENT = [510, 609], FRAMES = [509, 510, 520, 560, 609, 610, 1500];
const inM = f => f >= MOMENT[0] && f <= MOMENT[1];
const pick = (r, f) => r.bones[f].you.inFrame;
const same = s => fs.readFileSync(s.filmJson).equals(s.pristine);

async function part(s, kind) {
  const B = await snap(s, FRAMES, { who: ['you'], name: 'before' });
  await jump(s, 520);
  const r = await edit(s, { a: 'p-hide', v: kind });
  const A = await snap(s, FRAMES, { who: ['you'], name: 'after' });
  const px = Object.fromEntries(FRAMES.map((f, i) => { const d = diffBuf(B.photos[i].buf, A.photos[i].buf, B.photos[i].w); return [f, { px: d.px, inFrameBefore: pick(B, f), inFrameAfter: pick(A, f) }]; }));
  check(s, { name: `hide ${kind}: what changed in film.json`, measured: r.film.map(c => `${c.op} ${c.path}`).slice(0, 6), bar: 'info', source: 'tester choice', ok: r.film.length > 0 });
  check(s, { name: `hide ${kind}: pixels per frame`, measured: px, bar: 'info', source: 'tester choice', ok: true });
  if (kind === 'moment') {
    check(s, { name: 'Otis in frame at 509', measured: pick(A, 509), bar: 'in frame', source: 'spec', ok: pick(A, 509) === true });
    const gone = FRAMES.filter(inM);
    check(s, { name: `Otis out of frame at ${gone.join(', ')}`, measured: Object.fromEntries(gone.map(f => [f, pick(A, f)])), bar: 'out of frame in 510-609', source: 'spec', ok: gone.every(f => pick(A, f) === false) });
    check(s, { name: 'Otis in frame at 610', measured: pick(A, 610), bar: 'in frame', source: 'spec', ok: pick(A, 610) === true });
  } else {
    const was = FRAMES.filter(f => pick(B, f));
    check(s, { name: `Otis out of frame at every frame he was in (${was.join(', ')})`, measured: Object.fromEntries(FRAMES.map(f => [f, pick(A, f)])), bar: 'out of frame everywhere', source: 'spec', ok: was.length > 0 && FRAMES.every(f => pick(A, f) === false) });
  }
  await jump(s, 520);
  await edit(s, { a: 'p-hide', v: kind });
  check(s, { name: `hide ${kind}, then un-hide: film.json byte-equal to the start`, measured: same(s), bar: 'byte-equal', source: 'spec', ok: same(s) });
}

export default {
  id: 'E6', o: { at: 520, runs: 3, profile: 'warm', tab: 'People', pick: 'you' },
  body: async s => { await part(s, 'moment'); await s.reset(); await part(s, 'film'); },
};
