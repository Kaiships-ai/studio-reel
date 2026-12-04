import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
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
  assert.deepEqual(R.warnings, []);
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
  assert.deepEqual(R.warnings.map(f => f.split(' ')[0]), S.lines.map(l => l.id));
  assert.ok(R.warnings.every(f => /no extra is ever in frame/.test(f)));
});

test('control: the dress layer off falls back to the world class\'s fixed list, and the check fails each place', () => {
  const S = bulls(), { R } = build(S, LAYERS.filter(l => l !== 'dress'));
  assert.deepEqual(R.warnings, S.places.map(p => `${p.id}: the dressing is not the place's own list (the world class's fixed list)`));
});

test('control: extras standing where no camera looks are measured as unseen', () => {
  const S = bulls(), B = buildFilm(structuredClone(S), wordsOf(S), 'b', 30, LAYERS);
  for (const A of B.data) for (const [id, keys] of Object.entries(A.anim)) if (isExtra(id)) for (const k of keys) k.pos = [k.pos[0] + 60, k.pos[1]];
  const R = crowdReport(S, B.data, lineFrames(S, wordsOf(S)).lines);
  assert.equal(R.warnings.length, S.lines.length);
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

test('pickCrew keeps a crew that holds, asks once for the rest, repairs once', async () => {
  const kept = bulls(), asks = [], eras = await placeEras(kept);
  assert.ok(Object.values(eras).every(e => e === 'modern'));
  assert.deepEqual(pickCrew(kept, t => { asks.push(t); return ''; }, eras), { asked: 0 });
  assert.equal(asks.length, 0);
  const S = bulls(false), good = JSON.stringify({ places: bulls().places.map(p => ({ id: p.id, ...p.crew })) });
  const replies = ['not json', good];
  assert.deepEqual(pickCrew(S, () => replies.shift(), eras), { asked: 2 });
  assert.deepEqual(S.places.map(p => p.crew.dress), bulls().places.map(p => p.crew.dress));
});

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'crew-'));
for (const [what, fail] of [['offline', () => { throw new Error('claude -p: spawnSync claude ENOENT (exit null)'); }],
  ['a timeout', () => { throw new Error('claude -p: spawnSync claude ETIMEDOUT (exit null)'); }], ['an error reply', () => { throw new Error('claude -p: overloaded'); }],
  ['bad JSON twice', () => 'not json'], ['a wrong crew twice', () => '{"places": []}']])
  test(`the crew stage on ${what} skips crowd and dress with the reason and never throws`, async () => {
    const S = bulls(false), eras = await placeEras(S), r = pickCrew(S, fail, eras, { cache: tmp() });
    assert.deepEqual(r.skipped, S.places.map(p => p.id));
    assert.match(r.why, /crew call failed|not JSON|no crew|jobs must be/);
    assert.ok(S.places.every(p => !p.crew));
    const { B, R } = build(S);
    assert.ok(B.data.flatMap(d => d.acts || [d]).every(A => !Object.keys(A.cast).some(isExtra) && !A.setOpts.dense?.list));
    assert.deepEqual(R.warnings, []);
  });

test('a held reply is cached by its prompt: the same places again make no call, other places ask', async () => {
  const cache = tmp(), eras = await placeEras(bulls()), good = JSON.stringify({ places: bulls().places.map(p => ({ id: p.id, ...p.crew })) });
  const first = bulls(false); assert.deepEqual(pickCrew(first, () => good, eras, { cache }), { asked: 1 });
  let calls = 0; const again = bulls(false);
  assert.deepEqual(pickCrew(again, () => { calls++; return good; }, eras, { cache }), { asked: 0, cached: true });
  assert.equal(calls, 0);
  assert.deepEqual(again.places.map(p => p.crew), first.places.map(p => p.crew));
  const moved = bulls(false); moved.places[0].what += ' at night';
  assert.equal(pickCrew(moved, () => { calls++; return good; }, eras, { cache }).asked, 1);
  assert.equal(calls, 1);
});

for (const era of ['Victorian London 1880s', 'ancient Rome', 'cyberpunk 2090', '1990s', 'Y2K', ''])
  test(`a place of era "${era}" is held: no dress rows, a model's taxi is refused, its people still come`, async () => {
    const p = { id: 'p1', what: 'a busy street', era, palette: ['#aaaaaa', '#333333'] }, plan = { places: [p] }, eras = await placeEras(plan);
    assert.equal(eras.p1, null);
    assert.deepEqual(dressRows(eras.p1), []);
    const jobs = [{ role: 'everyman', does: 'watch', n: 4 }];
    assert.ok(crewFaults(p, { jobs, dress: ['street/taxi', 'office/computer-screen', 'misc/crate'] }, []).length);
    const r = pickCrew(plan, () => JSON.stringify({ places: [{ id: 'p1', jobs, dress: ['street/taxi', 'office/computer-screen', 'misc/crate'] }] }), eras);
    assert.deepEqual([r.skipped, p.crew], [['p1'], undefined]);
    assert.equal(pickCrew(plan, () => JSON.stringify({ places: [{ id: 'p1', jobs, dress: [] }] }), eras).asked, 1);
    assert.deepEqual(p.crew.dress, []);
  });

test('a held place with people and no dress gets its extras and the world class\'s own list, with no warning', () => {
  const S = bulls(); for (const p of S.places) p.crew.dress = [];
  const { B, R } = build(S);
  for (const A of B.data.flatMap(d => d.acts || [d])) { assert.ok(Object.keys(A.cast).some(isExtra), A.name); assert.equal(A.setOpts.dense.list, undefined, A.name); }
  assert.ok(R.warnings.every(w => !/dressing/.test(w)));
});

test('only the ricksclips recipe runs the crowd and dress layers', () => {
  for (const id of recipeIds()) { const L = readRecipe(id).recipe.layers; assert.equal(L.includes('crowd') || L.includes('dress'), id === 'ricksclips', id); }
});

test('a place where the script stages a crowd action needs watchers: a crew of workers only is a fault there and nowhere else', () => {
  const p = { id: 'ring-sand' }, workers = { jobs: [{ role: 'worker', does: 'work', n: 2 }], dress: [] };
  assert.match(crewFaults(p, workers, [], ['freezes on "stops"']).join('\n'), /needs a watch row/);
  assert.deepEqual(crewFaults(p, workers, []), []);
  assert.deepEqual(crewFaults(p, { ...workers, jobs: [...workers.jobs, { role: 'neighbour', does: 'watch', n: 4 }] }, [], ['freezes on "stops"']), []);
});
