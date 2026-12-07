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
    // spec: "he disappears exactly at those frames". Frames outside the moment keep what they showed before (in the pristine film he is not in frame at 609-610: the shot is the bull)
    const outside = FRAMES.filter(f => !inM(f));
    check(s, { name: `outside the moment (${outside.join(', ')}) he is in frame exactly as before`, measured: Object.fromEntries(outside.map(f => [f, { before: pick(B, f), after: pick(A, f) }])), bar: 'same as before', source: 'spec', ok: outside.every(f => pick(A, f) === pick(B, f)) });
    const was = FRAMES.filter(f => inM(f) && pick(B, f));
    check(s, { name: `he was in frame at ${was.join(', ')} before; out of frame after, and out at every frame of 510-609`, measured: Object.fromEntries(FRAMES.filter(inM).map(f => [f, pick(A, f)])), bar: 'out of frame in 510-609', source: 'spec', ok: was.length > 0 && FRAMES.filter(inM).every(f => pick(A, f) === false) });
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
