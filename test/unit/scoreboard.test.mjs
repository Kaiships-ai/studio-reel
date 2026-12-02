// tools/review/scoreboard.mjs, the pure parts: a side's row from the judges' blind replies (sides unshuffled right), the
// before -> after call against the noise floor, the judge plan's pairing, and the film rows from oneline.json.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path';
import crypto from 'node:crypto';
import { sideRow, compare, judgePlan, filmRows, JUDGES, NOISE_PTS } from '../../styles/stick-man/tools/review/scoreboard.mjs';

test('at least 6 judges', () => { assert.ok(JUDGES >= 6); });

test('a side row reads ours and rick back from the shuffled sides', () => {
  const R = sideRow([{ oursFirst: true, v1: 40, v2: 80, pick: 2, void1: 2, void2: 0 }, { oursFirst: false, v1: 90, v2: 50, pick: 2, void1: 0, void2: 4 }], 2);
  assert.equal(R.ours, 45); assert.equal(R.rick, 85); assert.equal(R.gap, 40);
  assert.equal(R.win_rate, 0.5);   // judge 2 picked Video 2 = ours
  assert.equal(R.void_frames_ours, 3); assert.equal(R.void_frames_rick, 0);
  // control: reading the sides the wrong way round gives the opposite gap
  const wrong = sideRow([{ oursFirst: false, v1: 40, v2: 80, pick: 2 }, { oursFirst: true, v1: 90, v2: 50, pick: 2 }], 2);
  assert.equal(wrong.gap, -40);
  assert.equal(sideRow([{ oursFirst: true, v1: 'x', v2: 50 }], 1).judges, 0, 'a garbage reply is not counted');
  assert.equal(sideRow([{ oursFirst: true, v1: null, v2: 50 }], 1).state, 'UNMEASURED', 'a null score is not a 0');
});

test('before -> after: under NOISE_PTS is noise, either way', () => {
  const side = gap => sideRow([0, 1, 2, 3, 4, 5].map(j => ({ j, oursFirst: true, v1: 70 - gap, v2: 70, pick: 2 })));
  assert.equal(compare(side(40), side(40 - (NOISE_PTS - 1))).verdict, 'noise');
  assert.equal(compare(side(40), side(40 - NOISE_PTS)).verdict, 'better');
  assert.equal(compare(side(30), side(30 + NOISE_PTS)).verdict, 'worse');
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

// ---- the command end to end on a fake judge (CLAUDE_BIN): answers missing must never give a verdict or a 0 exit
import { spawnSync } from 'node:child_process';
import { run, env } from '../../kit/env.mjs';
const E = env(), skip = !(E.tools?.ffmpeg && E.tools?.ffprobe) && 'needs ffmpeg and ffprobe';   // the fast tier in CI has neither
const SB = path.resolve(import.meta.dirname, '../../styles/stick-man/tools/review/scoreboard.mjs');
const FAKE = `#!/usr/bin/env node
const fs = require('fs'); let input = ''; process.stdin.on('data', d => input += d); process.stdin.on('end', () => {
  const mode = process.env.FAKE_MODE;
  if (mode === 'fail') process.exit(1);
  if (mode === 'one') { try { fs.openSync(process.env.FAKE_LOCK, 'wx'); } catch { process.exit(1); } }
  const r = { type: 'result', is_error: false, result: JSON.stringify({ v1: 40, v2: 70, pick: 2, void1: 0, void2: 0, why: 'fake' }), total_cost_usd: 0,
    usage: { input_tokens: 1, output_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 } };
  process.stdout.write(JSON.stringify(r) + '\\n'); });
`;
function setup() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'scoreboard-cli-')), fake = path.join(dir, 'fake-claude.cjs');
  fs.writeFileSync(fake, FAKE); fs.chmodSync(fake, 0o755);
  for (const [n, c] of [['rick', 'red'], ['a', 'blue'], ['b', 'green']])
    assert.equal(run('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `color=c=${c}:s=90x160:r=30:d=4`, '-pix_fmt', 'yuv420p', path.join(dir, `${n}.mp4`)], { capture: true }).status, 0);
  return { dir, fake };
}
const cli = (d, mode, args) => spawnSync(process.execPath, [SB, '--rick', path.join(d.dir, 'rick.mp4'), ...args, '--out', path.join(d.dir, `out-${mode}-${args.length}`), '--frames', '4'],
  { env: { ...process.env, CLAUDE_BIN: d.fake, FAKE_MODE: mode, FAKE_LOCK: path.join(d.dir, `lock-${mode}-${args.length}`) }, encoding: 'utf8', timeout: 120000 });
const board = (d, mode, args) => JSON.parse(fs.readFileSync(path.join(d.dir, `out-${mode}-${args.length}`, 'scoreboard.json'), 'utf8'));

test('scoreboard command: 1 of 6 judges answering is UNMEASURED, exit 2; all failing exits non-zero; 6 of 6 gives a verdict', { skip }, () => {
  const d = setup(), after = ['--after', path.join(d.dir, 'b.mp4')], both = ['--before', path.join(d.dir, 'a.mp4'), ...after];
  let r = cli(d, 'one', after);
  assert.equal(r.status, 2, r.stderr + r.stdout);
  assert.equal(board(d, 'one', after).ai_blind.after.state, 'UNMEASURED');
  assert.equal(board(d, 'one', after).ai_blind.after.judges, 1);
  r = cli(d, 'fail', after);
  assert.notEqual(r.status, 0, 'every judge failed: never exit 0');
  assert.equal(board(d, 'fail', after).change.verdict, 'UNMEASURED');
  r = cli(d, 'one', both);
  assert.equal(r.status, 2);
  assert.equal(board(d, 'one', both).change.verdict, 'UNMEASURED', 'one judge on one side is no before -> after');
  r = cli(d, 'ok', both);
  assert.equal(r.status, 0, r.stderr);
  const S = board(d, 'ok', both);
  assert.equal(S.ai_blind.before.judges, 6); assert.equal(S.change.paired, 6); assert.equal(S.change.verdict, 'noise');
  fs.rmSync(d.dir, { recursive: true, force: true });
});

test('compare: an UNMEASURED side, or fewer than 6 judges paired, is UNMEASURED', () => {
  const side = js => sideRow(js.map(j => ({ j, oursFirst: true, v1: 40, v2: 70, pick: 2 })));
  assert.equal(side([0]).state, 'UNMEASURED');
  assert.equal(compare(side([0]), side([0, 1, 2, 3, 4, 5])).verdict, 'UNMEASURED');
  assert.equal(compare(side([0, 1, 2, 3, 4, 5]), side([0, 1, 2, 3, 4, 5])).verdict, 'noise');
  assert.equal(compare(side([0, 1, 2, 3, 4, 5]), side([1, 2, 3, 4, 5, 6])).verdict, 'UNMEASURED', 'only 5 judges on both sides');
});
