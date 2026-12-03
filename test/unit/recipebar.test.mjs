import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { run, env } from '../../kit/env.mjs';
import { numbers, verdict, pairs, judge, barFaults, recipeSha } from '../../styles/stick-man/tools/run/recipebar.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const RECIPES = path.join(ROOT, 'styles/stick-man/recipes');
const T = env().tools, skip = !(T?.ffmpeg && T?.ffprobe) && 'needs ffmpeg (pixi run studio install)';

const read = (a, b, win) => ({ shown: [a, b], judge: 0, winner: win === a ? 'A' : 'B' });
const both = (a, b, aWins) => [read(a, b, aWins ? a : b), read(b, a, aWins ? a : b)];
const fair = [...both('rick:x', 'rick:y', true), ...both('rick:y', 'rick:x', true)];

test('the numbers come from the reads: shares against rick, head to head, and the rick-vs-rick control per clip', () => {
  const R = [...both('v1', 'rick:x', true), ...both('v1', 'rick:y', false), ...both('bare', 'rick:x', false), ...both('bare', 'rick:y', false), ...both('v1', 'bare', true), ...fair];
  const N = numbers(R);
  assert.deepEqual([N.v1_vs_rick, N.bare_vs_rick, N.v1_vs_bare], [0.5, 0, 1]);
  assert.deepEqual(N.control, { per_clip: { 'rick:x': 0.5, 'rick:y': 0.5 }, min: 0.5, max: 0.5 });
  assert.equal(verdict(N).status, 'default');
});

test('the verdict falls back when the control is outside 40-60 %, the judge reads the position, or v1 does not beat the bare build', () => {
  const lopsided = numbers([...both('v1', 'rick:x', true), ...both('v1', 'bare', true), ...both('rick:x', 'rick:y', true), ...both('rick:y', 'rick:x', false)]);
  assert.deepEqual([lopsided.control.min, lopsided.control.max], [0, 1]);
  assert.match(verdict(lopsided).why, /not trustworthy/); assert.equal(verdict(lopsided).status, 'candidate');
  const loses = numbers([...both('v1', 'rick:x', false), ...both('bare', 'rick:x', true), ...both('v1', 'bare', false), ...fair]);
  assert.equal(verdict(loses).status, 'candidate'); assert.match(verdict(loses).why, /does not beat/);
});

test('every pair is shown in both orders: v1 and bare against each rick clip, each rick pair, v1 against bare', () => {
  const P = pairs([{ id: 'rick:a' }, { id: 'rick:b' }, { id: 'rick:c' }]);
  assert.equal(P.length, 2 * (3 + 3 + 3 + 1));
  for (const [a, b] of P) assert.ok(P.some(([c, d]) => c === b && d === a), `${a} ${b} in one order only`);
});

test('judge shows each ordered pair to n fresh reads, keeps the winner as shown, and drops a reply that is not A or B', { skip }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-')), files = {};
  for (const [id, c] of [['v1', 'red'], ['bare', 'blue'], ['rick:a', 'green'], ['rick:b', 'white']]) {
    files[id] = path.join(d, `${id.replace(':', '-')}.mp4`);
    assert.equal(run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=${c}:s=72x128:d=1:r=8`, '-pix_fmt', 'yuv420p', files[id]], { capture: true }).status, 0);
  }
  let calls = 0;
  const review = async content => { calls++; assert.equal(content[1].type, 'image'); return calls % 7 === 0 ? { winner: 'tie' } : { winner: 'A', reasons: ['top'] }; };
  const { reads, lost } = await judge({ files, n: 2, work: path.join(d, 'w'), review, width: 2 });
  const shown = pairs([{ id: 'rick:a' }, { id: 'rick:b' }]).length * 2;
  assert.equal(reads.length + lost.length, shown);
  assert.ok(reads.every(r => r.winner === 'A'));
  assert.equal(numbers(reads).picks_A, 1);
  assert.match(verdict(numbers(reads)).why, /picks the top row 1 of the time/);
});

test('a default recipe needs a fresh bar row whose numbers and verdict are its reads\'', () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'recipebar-check-')), rec = path.join(d, 'recipes'), bar = path.join(d, 'bar');
  fs.mkdirSync(rec); fs.mkdirSync(bar);
  const recipe = JSON.parse(fs.readFileSync(path.join(RECIPES, 'ricksclips.json'), 'utf8'));
  const put = (status, extra = {}) => fs.writeFileSync(path.join(rec, 'ricksclips.json'), JSON.stringify({ ...recipe, status, ...extra }));
  const reads = [...both('v1', 'rick:x', true), ...both('bare', 'rick:x', false), ...both('v1', 'bare', true), ...fair];
  const row = { blind: true, recipe_sha: recipeSha('ricksclips'), numbers: numbers(reads), verdict: 'default', reads };
  put('candidate'); assert.deepEqual(barFaults({ recipes: rec, bar }), []);
  put('default'); assert.match(barFaults({ recipes: rec, bar }).join(), /no bar row/);
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify(row)); assert.deepEqual(barFaults({ recipes: rec, bar }), []);
  put('default', { version: 2 }); assert.match(barFaults({ recipes: rec, bar }).join(), /stale bar row/);
  put('default');
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify({ ...row, numbers: { ...row.numbers, v1_vs_rick: 0.9 } }));
  assert.match(barFaults({ recipes: rec, bar }).join(), /hand edit/);
  const lost = [...both('v1', 'rick:x', false), ...both('bare', 'rick:x', true), ...both('v1', 'bare', false), ...fair];
  fs.writeFileSync(path.join(bar, 'ricksclips.json'), JSON.stringify({ ...row, reads: lost, numbers: numbers(lost) }));
  assert.match(barFaults({ recipes: rec, bar }).join(), /verdict default is not its reads' candidate[\s\S]*status default but the bar's verdict is candidate/);
});

test('the repo\'s recipes pass the bar check', () => assert.deepEqual(barFaults(), []));
