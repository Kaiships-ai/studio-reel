import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { run, env } from '../../kit/env.mjs';
import { numbers, verdict, triplets, judge, barFaults, recipeSha } from '../../styles/stick-man/tools/run/recipebar.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RECIPES = path.join(ROOT, 'styles/stick-man/recipes');
const T = env().tools, skip = !(T?.ffmpeg && T?.ffprobe) && 'needs ffmpeg (pixi run studio install)';

const read = (R, a, b, win) => ({ shown: [R, a, b], judge: 0, closer: win === a ? 'A' : 'B' });
const both = (R, a, b, aWins) => [read(R, a, b, aWins ? a : b), read(R, b, a, aWins ? a : b)];
const E = x => `${x}#early`, La = x => `${x}#late`;
const twins = (R, x) => [read(R, E(x), La(x), E(x)), read(R, E(x), La(x), La(x)), read(R, La(x), E(x), La(x)), read(R, La(x), E(x), E(x))];
const sameFilm = (x, y, wins) => both(`${x}#h0`, `${x}#h1`, `${y}#h1`, wins);
const fair = [...twins('rick:x', 'rick:y'), ...twins('rick:y', 'rick:x'), ...sameFilm('rick:x', 'rick:y', true), ...sameFilm('rick:y', 'rick:x', true)];
const wins = [...both('rick:x', 'v1', 'rick:y', true), ...both('rick:x', 'bare', 'rick:y', false), ...both('rick:x', 'v1', 'bare', true)];
const loses = [...both('rick:x', 'v1', 'rick:y', false), ...both('rick:x', 'bare', 'rick:y', true), ...both('rick:x', 'v1', 'bare', false)];

test('the numbers come from the reads: shares against rick, head to head, the null control per clip and the same-film control', () => {
  const N = numbers([...wins, ...both('rick:y', 'v1', 'rick:x', false), ...both('rick:y', 'bare', 'rick:x', false), ...fair]);
  assert.deepEqual([N.v1_vs_rick, N.bare_vs_rick, N.v1_vs_bare], [0.5, 0, 1]);
  assert.deepEqual(N.control, { all: 0.5, per_clip: { 'rick:x': 0.5, 'rick:y': 0.5 }, min: 0.5, max: 0.5 });
  assert.equal(N.same_film, 1); assert.equal(N.picks_A, 0.5);
  assert.equal(verdict(N).status, 'default');
});

test('a SAME read counts half to each side and is left out of the position share', () => {
  const N = numbers([...wins, ...fair, { shown: ['rick:x', E('rick:y'), La('rick:y')], judge: 0, closer: 'SAME' }]);
  assert.equal(N.control.per_clip['rick:x'], 0.5); assert.equal(N.picks_A, numbers([...wins, ...fair]).picks_A);
});

test('the verdict falls back when the null control is outside 40-60 %, the same film does not win, the judge reads the position, or v1 does not beat the bare build', () => {
  const early = (R, x) => [read(R, E(x), La(x), E(x)), read(R, La(x), E(x), E(x))];
  const lopsided = numbers([...wins, ...early('rick:x', 'rick:y'), ...early('rick:y', 'rick:x'), ...fair.slice(8)]);
  assert.deepEqual([lopsided.control.all, lopsided.control.min], [1, 1]);
  assert.match(verdict(lopsided).why, /not trustworthy/); assert.equal(verdict(lopsided).status, 'candidate');
  const blind = numbers([...wins, ...fair.slice(0, 8), ...sameFilm('rick:x', 'rick:y', false)]);
  assert.equal(blind.same_film, 0); assert.match(verdict(blind).why, /does not measure likeness/);
  const middle = numbers([...wins.map(r => ({ ...r, closer: 'A' })), ...fair]);
  assert.match(verdict(middle).why, /picks the middle row/);
  const L = verdict(numbers([...loses, ...fair]));
  assert.equal(L.status, 'candidate'); assert.match(L.why, /does not beat/);
});

test('every sheet is shown with A and B in both orders: per rick clip, v1 against bare, v1 and bare against each other clip, both controls', () => {
  const P = triplets(['rick:a', 'rick:b', 'rick:c']);
  assert.equal(P.length, 3 * 2 * (1 + 4 * 2));
  for (const [R, a, b] of P) assert.ok(P.some(([S, c, d]) => S === R && c === b && d === a), `${R} ${a} ${b} in one order only`);
  assert.ok(P.some(([R, a, b]) => R === 'rick:a' && a === 'rick:b#early' && b === 'rick:b#late'), 'another clip\'s #early row against its #late row, under R');
  assert.ok(P.some(([R, a, b]) => R === 'rick:a#h0' && a === 'rick:a#h1' && b === 'rick:b#h1'), 'R\'s own second half against another clip\'s under R\'s first half');
});

test('judge shows each sheet to n fresh reads, keeps the pick as shown, and drops a reply that is not A or B', { skip }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-')), files = {};
  for (const [id, c] of [['v1', 'red'], ['bare', 'blue'], ['rick:a', 'green'], ['rick:b', 'white']]) {
    files[id] = path.join(d, `${id.replace(':', '-')}.mp4`);
    assert.equal(run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=${c}:s=72x128:d=2:r=8`, '-pix_fmt', 'yuv420p', files[id]], { capture: true }).status, 0);
  }
  let calls = 0;
  const review = async content => { calls++; assert.equal(content[1].type, 'image'); return calls % 7 === 0 ? { closer: 'tie' } : { closer: 'A', reasons: ['middle'] }; };
  const { reads, lost } = await judge({ files, n: 2, work: path.join(d, 'w'), review, width: 2 });
  assert.equal(reads.length + lost.length, triplets(['rick:a', 'rick:b']).length * 2);
  assert.ok(reads.every(r => r.closer === 'A'));
  assert.equal(numbers(reads).picks_A, 1);
  assert.match(verdict(numbers(reads)).why, /does not measure likeness/);
});

test('a default recipe needs a fresh bar row whose numbers and verdict are its reads\'', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-check-')), rec = path.join(d, 'recipes'), bar = path.join(d, 'bar');
  fs.mkdirSync(rec); fs.mkdirSync(bar);
  const recipe = JSON.parse(fs.readFileSync(path.join(RECIPES, 'ricksclips.json'), 'utf8'));
  const put = (status, extra = {}) => fs.writeFileSync(path.join(rec, 'ricksclips.json'), JSON.stringify({ ...recipe, status, ...extra }));
  const reads = [...wins, ...fair];
  const row = { blind: true, recipe_sha: recipeSha('ricksclips'), numbers: numbers(reads), verdict: 'default', reads };
  put('candidate'); assert.deepEqual(barFaults({ recipes: rec, bar }), []);
  put('default'); assert.match(barFaults({ recipes: rec, bar }).join(), /no bar row/);
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify(row)); assert.deepEqual(barFaults({ recipes: rec, bar }), []);
  put('default', { version: 2 }); assert.match(barFaults({ recipes: rec, bar }).join(), /stale bar row/);
  put('default');
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify({ ...row, numbers: { ...row.numbers, v1_vs_rick: 0.9 } }));
  assert.match(barFaults({ recipes: rec, bar }).join(), /hand edit/);
  const lost = [...loses, ...fair];
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify({ ...row, reads: lost, numbers: numbers(lost) }));
  assert.match(barFaults({ recipes: rec, bar }).join(), /verdict default is not its reads' candidate[\s\S]*status default but the bar's verdict is candidate/);
});

test('the repo\'s recipes pass the bar check', () => assert.deepEqual(barFaults(), []));
