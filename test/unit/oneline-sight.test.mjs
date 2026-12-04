import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFilm } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { cameraFaults } from '../../styles/stick-man/tools/run/oneline-camera.mjs';
import { emanataFaults, markSpan } from '../../styles/stick-man/tools/run/oneline-emanata.mjs';
import { restSpot, clearX, ANIMALS, LANE } from '../../styles/stick-man/tools/run/oneline-staging.mjs';
import { sightFaults, bodiesAt, coverOf, SIGHT } from '../../styles/stick-man/tools/run/oneline-sight.mjs';
import { readRecipe } from '../../styles/stick-man/tools/run/recipe.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FIX = path.join(ROOT, 'test/fixtures/regress/bulls');
const read = f => JSON.parse(fs.readFileSync(path.join(FIX, f), 'utf8'));
const bulls = () => buildFilm(read('plan.json'), read('words.json'), 'b', 30, readRecipe('ricksclips').recipe.layers, { captions: 'word' });
const actOf = (B, f) => B.data.find(d => f >= d.frames[0] && f <= d.frames[1]);

test('the bulls film (the full run\'s plan and take): no lead, other or bull hidden behind a body, every kept head mark seen, the first frame shows the lead whole', () => {
  const B = bulls();
  assert.deepEqual(cameraFaults(B.data, B.staging).faults, []);
  assert.deepEqual(emanataFaults(B.data, B.emanata, B.staging), []);
  const marks = B.emanata.filter(r => r.mark), kept = marks.filter(r => !r.dropped);
  assert.ok(kept.length >= 12 && kept.length >= marks.length - 2, `${kept.length} of ${marks.length} marks kept`);
});

test('the sight gate fails a bull that stands in front of the farmer, and passes one that runs past him', () => {
  const B = bulls(), D = actOf(B, 1000), cam = D.direct.find(e => e.at.f === 1000).cam, p1 = D.cast.p1.at;
  const keys = (x, y, f0, f1, to) => [{ f: f0, p: [x, y], stop: true }, { f: f1, p: to || [x, y], stop: true }];
  const at = D.frames, front = [p1[0] + (cam.pos[0] - p1[0]) * 0.4, p1[1] + (cam.pos[1] - p1[1]) * 0.4];
  const standing = { ...D, direct: D.direct.map(e => ({ ...e, cam })), make: { ...D.make, creature_bull: { ...D.make.creature_bull, keys: keys(front[0], front[1], at[0], at[1]) } } };
  assert.ok(sightFaults([standing]).some(f => f.who === 'p1' && f.by === 'creature_bull'), 'a bull standing between the lens and the farmer fails');
  const cross = (to) => ({ ...standing, make: { ...standing.make, creature_bull: { ...standing.make.creature_bull, keys: [{ f: 990, p: [front[0] - 6, front[1]], stop: true }, { f: 990 + to, p: [front[0] + 6, front[1]], stop: true }] } } });
  assert.ok(!sightFaults([cross(60)]).some(f => f.who === 'p1' && f.by === 'creature_bull'), 'a run past him at 6 m/s is a pass');
  assert.ok(sightFaults([cross(400)]).some(f => f.who === 'p1' && f.by === 'creature_bull'), 'a slow walk past him at 0.9 m/s hides him: fails');
});

test('the hook gate fails a first frame that cuts the lead at the edge', () => {
  const B = bulls(), D = B.data[0], c = D.direct[0].cam, off = { ...c, pos: [c.pos[0] + 2.2, ...c.pos.slice(1)], aim: [c.aim[0] + 2.2, ...c.aim.slice(1)] };
  const moved = [{ ...D, direct: D.direct.map((e, i) => i < 3 ? { ...e, cam: off } : e) }, ...B.data.slice(1)];
  assert.ok(cameraFaults(moved, B.staging).faults.some(f => f.kind === 'hook'));
});

test('a head mark is seen: one behind a body, or cut by its owner\'s next face before SIGHT.markSeen frames, fails', () => {
  const B = bulls(), D = actOf(B, 1318), i = B.data.indexOf(D), b = D.beats.find(q => q.mark && q.who === 'p1' && q.f >= 1310);
  assert.ok(b && markSpan(D, b)[1] - markSpan(D, b)[0] >= SIGHT.markSeen);
  const cutShort = structuredClone(B.data); cutShort[i].beats.push({ f: b.f + 2, who: 'p1', expr: 'happy' });
  const says = data => emanataFaults(data, B.emanata, B.staging).map(f => f.fault).join('\n');
  assert.equal(says(B.data), '', 'control: as built, seen');
  assert.match(says(cutShort), /p1's "exclaim" at f\d+ is seen [0-5] frames/);
  const hidden = structuredClone(B.data), cam = hidden[i].direct.find(e => e.at.f === b.f).cam, p = hidden[i].cast.p1.at;
  hidden[i].make.creature_bull.keys = [{ f: hidden[i].frames[0], p: [p[0] + (cam.pos[0] - p[0]) * 0.3, p[1] + (cam.pos[1] - p[1]) * 0.3], stop: true }];
  hidden[i].direct = hidden[i].direct.map(e => ({ ...e, cam: { ...cam, pos: [cam.pos[0], cam.pos[1], 1.0], aim: [p[0], p[1], 1.2] } }));
  assert.match(says(hidden), /p1's "exclaim" at f\d+ is seen [0-5] frames/);
});

test('restSpot: an animal stops in its own column, clear of every person; the spot it was sent to may be in front of one (the control)', () => {
  const A = ANIMALS.bull, people = [[0, -0.6], [0.75, 0.3]], from = [3, -1.4];
  for (const to of [[1.15, -1.4], [0.6, -1.4], [-0.2, -1.4], [2.0, -1.4]]) {
    const s = restSpot(to, from, people, A), need = A.len / 2 * 0.99;
    assert.ok(people.every(p => Math.abs(s[0] - p[0]) >= need), JSON.stringify({ to, s }));
    assert.equal(s[1], to[1]);
  }
  assert.ok(people.some(p => Math.abs(1.15 - p[0]) < A.len / 2), 'control: the spot it was sent to stands in front of the farmer');
  assert.ok(restSpot([0.6, -1.4], from, people, A, true)[0] < 0, 'going past: on along its way');
  assert.deepEqual(clearX([5, 0], [6, 0], people, 1), [5, 0], 'a spot already clear stays');
  assert.ok(LANE.side > 0 && LANE.cloth >= LANE.body);
});

test('coverOf: a body nearer the lens over another counts, one behind it does not', () => {
  const D = { frames: [0, 10], anim: { you: [{ f: 0, pos: [0, 0] }], p1: [{ f: 0, pos: [0, 2] }] } }, cam = { pos: [0, -4, 1.2], aim: [0, 0, 1.2], lens: 28 };
  assert.ok(coverOf(cam, bodiesAt(D, 0), 'p1').share > SIGHT.max);
  assert.equal(coverOf(cam, bodiesAt(D, 0), 'you').share, 0);
});
