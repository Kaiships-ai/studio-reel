// tools/review/scoreboard.mjs, the pure parts: a side's row from the judges' blind replies (sides unshuffled right), the
// before -> after call against the noise floor, the judge plan's pairing, and the film rows from oneline.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import crypto from 'node:crypto';
import { sideRow, compare, judgePlan, filmRows, JUDGES, NOISE_PTS } from '../../styles/stick-man/tools/review/scoreboard.mjs';

test('at least 6 judges, noise under 7 points', () => { assert.ok(JUDGES >= 6); assert.equal(NOISE_PTS, 7); });

test('a side row reads ours and rick back from the shuffled sides', () => {
  const R = sideRow([{ oursFirst: true, v1: 40, v2: 80, pick: 2, void1: 2, void2: 0 }, { oursFirst: false, v1: 90, v2: 50, pick: 2, void1: 0, void2: 4 }]);
  assert.equal(R.ours, 45); assert.equal(R.rick, 85); assert.equal(R.gap, 40);
  assert.equal(R.win_rate, 0.5);   // judge 2 picked Video 2 = ours
  assert.equal(R.void_frames_ours, 3); assert.equal(R.void_frames_rick, 0);
  // control: reading the sides the wrong way round gives the opposite gap
  const wrong = sideRow([{ oursFirst: false, v1: 40, v2: 80, pick: 2 }, { oursFirst: true, v1: 90, v2: 50, pick: 2 }]);
  assert.equal(wrong.gap, -40);
  assert.equal(sideRow([{ oursFirst: true, v1: 'x', v2: 50 }]).judges, 0, 'a garbage reply is not counted');
});

test('before -> after: under 7 points is noise, either way', () => {
  assert.equal(compare({ gap: 40 }, { gap: 34 }).verdict, 'noise');
  assert.equal(compare({ gap: 40 }, { gap: 33 }).verdict, 'better');
  assert.equal(compare({ gap: 30 }, { gap: 37 }).verdict, 'worse');
  assert.equal(compare({ gap: null }, { gap: 3 }).verdict, 'unmeasured');
});

test('the judge plan is seeded and the same for every side', () => {
  assert.deepEqual(judgePlan(6, 7, 64.8, 30), judgePlan(6, 7, 64.8, 30));
  const P = judgePlan(6, 7, 64.8, 30);
  assert.ok(P.every(J => J.rickT0 >= 0 && J.rickT0 <= 34.8));
  assert.ok(P.some(J => J.oursFirst) && P.some(J => !J.oursFirst), 'both sides used');
});

test('film rows: a hand edit after the run counts as a manual fix', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scoreboard-')), w = (f, t) => fs.writeFileSync(path.join(dir, f), t);
  const h = t => crypto.createHash('sha256').update(t).digest('hex').slice(0, 16);
  w('reel.js', 'a'); w('storyboard.json', 'b');
  w('oneline.json', JSON.stringify({ total_s: 120, ai: { calls: [{}], tokens: 5000, cost_usd: 0.03 }, storyreel: { state: 'PASS' }, check: { state: 'PASS' }, generated: { 'reel.js': h('a'), 'storyboard.json': h('b') } }));
  let R = filmRows(dir);
  assert.equal(R.machine_min, 2); assert.equal(R.manual_fixes.count, 0); assert.equal(R.gates.first_pass, true);
  w('reel.js', 'a, fixed by hand');
  R = filmRows(dir);
  assert.equal(R.manual_fixes.count, 1); assert.deepEqual(R.manual_fixes.changed, ['reel.js']);
  w('oneline.json', JSON.stringify({ total_s: 60, check: { state: 'PASS' }, storyreel: { state: 'FAIL' } }));
  assert.equal(filmRows(dir).gates.first_pass, false, 'a failed story reel is not a first pass');
  fs.rmSync(dir, { recursive: true, force: true });
});
