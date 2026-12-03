import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm, lineFrames } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { crowdReport, crewFaults, dressRows, pickCrew, isExtra, WATCH_CLEAR, JOB_MAX, DENSITY } from '../../styles/stick-man/tools/run/oneline-crowd.mjs';
import { readRecipe, recipeIds } from '../../styles/stick-man/tools/run/recipe.mjs';
import { placeEras } from '../../styles/stick-man/tools/run/oneline-places.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PLACE = { name: 'village bullring', words: ['bullring'], time: 'day', dark: true, practicals: [[-2, 4.5, 2.5], [4, 4.5, 2.5]], lightAt: [3.6, 4.5, 1], srcR: 0.6, about: 'a village bullring' };
const SCRIPT = path.join(ROOT, 'test/fixtures/s4-crowd/bulls-crew.json');
const bulls = (crew = true) => { const S = JSON.parse(fs.readFileSync(SCRIPT, 'utf8'));
  for (const p of S.places) { p.set = { kind: 'built', slug: 'bullring', module: '/styles/stick-man/kit/sets/places/bullring.js', place: PLACE }; if (!crew) delete p.crew; } return S; };
const wordsOf = S => S.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => ({ line: l.id, i, word: w, t0: k * 5 + i * 0.25, t1: k * 5 + i * 0.25 + 0.2 })));
const LAYERS = readRecipe('ricksclips').recipe.layers;
const build = (S, layers = LAYERS) => { const B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, layers); return { B, R: crowdReport(S, B.data, lineFrames(S, wordsOf(S)).lines) }; };

test('ricksclips: every bullring line shows the place\'s extras and every place is dressed from its own crew list', () => {
  assert.ok(LAYERS.includes('crowd') && LAYERS.includes('dress'));
  const S = bulls(), { B, R } = build(S);
  assert.deepEqual(R.faults, []);
  assert.equal(R.rows.length, S.lines.length);
  for (const A of B.data) {
    const crew = S.places.find(p => p.id === A.name).crew, ex = Object.keys(A.cast).filter(isExtra);
    const want = crew.jobs.reduce((n, j) => ({ ...n, [j.does]: (n[j.does] || 0) + j.n }), {});
    assert.equal(ex.length, Math.round(DENSITY * Math.min(JOB_MAX.watch, want.watch || 0)) + Math.round(DENSITY * Math.min(JOB_MAX.work, want.work || 0)), A.name);
    const L = A.setOpts.dense.list;
    assert.deepEqual([...new Set([...L.fore, ...L.mid, ...L.back])].sort(), [...crew.dress].sort(), A.name);
    assert.match(B.files['reel.js'] + (B.files['reel2.js'] || ''), new RegExp(`person\\(\\{"name":"PANTRY_${ex[0].toUpperCase()}"`));
  }
});

test('control: the crowd layer off leaves the bullring lines with no extras in frame, and the check names each line', () => {
  const S = bulls(), { R } = build(S, LAYERS.filter(l => l !== 'crowd'));
  assert.deepEqual(R.faults.map(f => f.split(' ')[0]), S.lines.map(l => l.id));
  assert.ok(R.faults.every(f => /no extra is ever in frame/.test(f)));
});

test('control: the dress layer off falls back to the world class\'s fixed list, and the check fails each place', () => {
  const S = bulls(), { R } = build(S, LAYERS.filter(l => l !== 'dress'));
  assert.deepEqual(R.faults, S.places.map(p => `${p.id}: the dressing is not the place's own list (the world class's fixed list)`));
});

test('control: extras standing where no camera looks are measured as unseen', () => {
  const S = bulls(), B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS);
  for (const A of B.data) for (const [id, keys] of Object.entries(A.anim)) if (isExtra(id)) for (const k of keys) k.pos = [k.pos[0] + 60, k.pos[1]];
  const R = crowdReport(S, B.data, lineFrames(S, wordsOf(S)).lines);
  assert.equal(R.faults.length, S.lines.length);
});

test('the extras stand behind the lead, out of its back and clear of its heroes, so the lead keeps the frame', () => {
  const S = bulls(), { B } = build(S);
  for (const A of B.data) {
    const lead = A.anim.you.flatMap(k => [k.pos[0], ...(k.to ? [k.to[0]] : [])]), [x0, x1] = [Math.min(...lead), Math.max(...lead)];
    const heroes = (A.setOpts.heroes || []).filter(h => !h[5]?.during);
    for (const [id, c] of Object.entries(A.cast).filter(([id]) => isExtra(id))) {
      assert.ok(c.at[1] >= 1.5, `${A.name} ${id} stands behind the lead's line`);
      if (/w\d+$/.test(id)) assert.ok(c.at[0] <= x0 - WATCH_CLEAR || c.at[0] >= x1 + WATCH_CLEAR, `${A.name} ${id} is not straight behind the lead`);
      for (const h of heroes) assert.ok(Math.hypot(c.at[0] - h[1], c.at[1] - h[2]) > 0.5, `${A.name} ${id} clear of ${h[0]}`);
      assert.ok(A.anim[id].every(k => ['neutral', 'happy'].includes(k.expr)), `${A.name} ${id}: calm faces`);
    }
  }
});

test('a crew holds only roles, jobs and its era\'s carded floor pieces', async () => {
  const p = { id: 'keep', what: 'a castle courtyard', era: 'medieval, the 1300s', palette: ['#aaaaaa', '#333333'] }, era = (await placeEras({ places: [p] })).keep;
  assert.equal(era, 'period');
  const rows = dressRows(era), ids = rows.map(r => r.id);
  assert.ok(ids.includes('outdoor/haystack') && !ids.includes('street/taxi'), 'a medieval place lists the haystack, never the taxi');
  assert.ok(!ids.includes('care-home/wall-clock'), 'nothing that hangs on a wall');
  const ok = { jobs: [{ role: 'worker', does: 'work', n: 2 }], dress: ids.slice(0, 3) };
  assert.deepEqual(crewFaults(p, ok, rows), []);
  assert.equal(crewFaults(p, { ...ok, jobs: [{ role: 'knight', does: 'work', n: 2 }] }, rows).length, 1);
  assert.equal(crewFaults(p, { ...ok, jobs: [{ role: 'worker', does: 'work', n: 9 }] }, rows).length, 1);
  assert.equal(crewFaults(p, { ...ok, dress: [...ids.slice(0, 2), 'street/taxi'] }, rows).length, 1);
  assert.equal(crewFaults(p, { ...ok, dress: ids.slice(0, 2) }, rows).length, 1);
});

test('pickCrew keeps a crew that holds, asks once for the rest, repairs once, and stops on a second bad reply', async () => {
  const kept = bulls(), asks = [], eras = await placeEras(kept);
  assert.ok(Object.values(eras).every(e => e === 'modern'));
  assert.deepEqual(pickCrew(kept, t => { asks.push(t); return ''; }, eras), { asked: 0 });
  assert.equal(asks.length, 0);
  const S = bulls(false), good = JSON.stringify({ places: bulls().places.map(p => ({ id: p.id, ...p.crew })) });
  const replies = ['not json', good];
  assert.deepEqual(pickCrew(S, () => replies.shift(), eras), { asked: 2 });
  assert.deepEqual(S.places.map(p => p.crew.dress), bulls().places.map(p => p.crew.dress));
  assert.throws(() => pickCrew(bulls(false), () => '{"places": []}', eras), /still has faults after one repair/);
});

test('only the ricksclips recipe runs the crowd and dress layers', () => {
  for (const id of recipeIds()) { const L = readRecipe(id).recipe.layers; assert.equal(L.includes('crowd') || L.includes('dress'), id === 'ricksclips', id); }
});
