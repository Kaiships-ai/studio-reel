// The dressing gates of a one-line film: what stands about each place belongs to it (kit/templates/dressing.js), and no
// dressing stands in front of a face in the shot camera.
//   node styles/stick-man/tools/run/oneline-dress.mjs <film dir> [--rows <shot-rows.jsonl>]   exit 1 on a fault
import fs from 'node:fs'; import path from 'node:path';
import { belongsTo } from '#kit/templates/dressing.js';
import { heroOf, STAND } from './oneline-plan.mjs';

export const COVER = { share: 0.25 };

/** every dressing id in a built film's acts against its place -> ['<act>: <id> does not belong to <place>'] */
export function dressFaults(data, plan) {
  const named = new Set(plan.lines.filter(l => l.hero).map(l => heroOf(l.hero))), out = [];
  for (const A of data) {
    const o = A.setOpts || {}, p = plan.places?.find(q => q.id === A.name), D = o.dense || {};
    const ok = belongsTo({ world: o.place ? null : o.world, words: o.place?.words, what: p?.what });
    const ids = [...['fore', 'mid', 'back'].flatMap(b => D.list?.[b] || []), ...(D.against || []).map(a => a.n),
      ...(o.heroes || []).filter(h => !named.has(h[0]) || h[0] === STAND).map(h => h[0])];
    for (const id of new Set(ids)) if (!ok.has(id)) out.push(`${A.name}: ${id} does not belong to ${o.place?.name || o.world || A.name}`);
  }
  return out;
}

const area = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
const meet = (a, b) => [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])];
const far = (c, p) => Math.hypot(p[0] - c[0], p[1] - c[1]);
/** the render's dbg rows -> a fault per dressing piece that hides over COVER.share of a face in front of it, first frame of each run */
export function coverFaults(rows) {
  const out = [], seen = new Set();
  for (const r of rows) {
    const C = r.camera?.pos; if (!C) continue;
    for (const [id, t] of Object.entries(r.track || {})) {
      if (!id.startsWith('dress:') || !t.shown || !t.box) continue;
      for (const [who, a] of Object.entries(r.actors || {})) {
        if (!a.inFrame || !a.head || area(a.head) <= 0 || far(C, t.c) >= far(C, a.pos)) continue;
        const k = `${id} ${who}`, share = area(meet(t.box, a.head)) / area(a.head);
        if (share > COVER.share && !seen.has(k)) { seen.add(k); out.push(`f${r.f}: ${id} covers ${Math.round(share * 100)} % of ${who}'s face`); }
      }
    }
  }
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const film = path.resolve(process.argv[2] || ''), i = process.argv.indexOf('--rows');
  if (!fs.existsSync(path.join(film, 'oneline.json'))) { console.error('usage: oneline-dress.mjs <film dir> [--rows <shot-rows.jsonl>]'); process.exit(2); }
  const L = JSON.parse(fs.readFileSync(path.join(film, 'oneline.json'), 'utf8')), data = JSON.parse(fs.readFileSync(path.join(film, 'data.json'), 'utf8'));
  const F = [...dressFaults(data, L.plan)];
  if (i > 0) F.push(...coverFaults(fs.readFileSync(path.resolve(process.argv[i + 1]), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l))));
  console.log(F.length ? F.join('\n') : 'dressing: every piece belongs to its place and no face is covered');
  process.exit(F.length ? 1 : 0);
}
