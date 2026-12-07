import test from 'node:test';
import assert from 'node:assert/strict';
import { diffBuf, exitCode, exitCodeOf, filmDiff, filmDiffEx, floorCheck, KitBlocked, KitFail, KitStuck, mdLine, outsideGlobs, runStatus, verdictStatus } from '../../.claude/skills/verify/kit/pure.mjs';
import { violations, check as lintLines } from '../../tools/lint/kitlines.mjs';

const beat = (f, to) => ({ who: 'you', do: 'set', key: 'show', f, to });
const film = beats => ({ acts: [{ frames: [0, 99], beats: [] }, { frames: [510, 700], beats, people: { cast: { you: { at: [0, 1] } }, anim: { you: [{ f: 510, pos: [0, 1] }, { f: 511, pos: [0, 2] }] } } }] });

test('filmDiff keys arrays by content: a new beat is one add, whatever its index', () => {
  const a = film([beat(520, false), beat(610, true)]), b = film([beat(520, false), beat(515, false), beat(610, true)]);
  const d = filmDiff(a, b);
  assert.deepEqual(d.map(c => [c.op, c.path]), [['add', 'acts@510/beats[who=you,do=set,key=show,f=515]']]);
});

test('filmDiff names the field that changed inside a matched entry', () => {
  const d = filmDiff(film([beat(610, true)]), film([beat(610, false)]));
  assert.deepEqual(d.map(c => [c.op, c.path, c.from, c.to]), [['change', 'acts@510/beats[who=you,do=set,key=show,f=610]/to', true, false]]);
});

test('filmDiff: a reordered array is no change; equal films give no change', () => {
  const a = film([beat(520, false), beat(610, true)]), b = film([beat(610, true), beat(520, false)]);
  assert.deepEqual(filmDiff(a, b), []);
  assert.deepEqual(filmDiff(a, structuredClone(a)), []);
});

test('filmDiff: anim entries are matched by frame; numbers inside are compared by index', () => {
  const a = film([]), b = structuredClone(a);
  b.acts[1].people.anim.you[1].pos = [0, 3]; b.acts[1].people.cast.you.at = [4, 1];
  assert.deepEqual(filmDiff(a, b).map(c => c.path), ['acts@510/people/cast/you/at/0', 'acts@510/people/anim/you[f=511]/pos/1']);
});

test('filmDiff: entries that share a key are told apart by content', () => {
  const x = { who: 'you', expr: 'happy' }, y = { who: 'you', expr: 'sad' };
  const d = filmDiff({ acts: [{ frames: [0, 1], beats: [x] }] }, { acts: [{ frames: [0, 1], beats: [x, y] }] });
  assert.equal(d.length, 1); assert.equal(d[0].op, 'add');
});

test('filmDiff: an array with no key falls back to index and warns', () => {
  const r = filmDiffEx({ extras: [{ q: 1 }] }, { extras: [{ q: 2 }] });
  assert.deepEqual(r.changes.map(c => c.path), ['extras/0/q']);
  assert.equal(r.warnings.length, 1);
});

test('outsideGlobs lists what no glob allows', () => {
  const d = filmDiff(film([beat(610, true)]), film([beat(610, false), beat(700, true)]));
  assert.deepEqual(outsideGlobs(d, ['acts@*/beats[who=you,do=set,key=show,*']), []);
  assert.deepEqual(outsideGlobs(d, ['acts@*/beats[who=you,do=set,key=show,f=700]']).map(c => c.op), ['change']);
});

test('diffBuf counts pixels, max channel and the split by box', () => {
  const a = Buffer.alloc(4 * 4 * 4), b = Buffer.from(a);
  b[0] = 10; b[4 * 3 + 1] = 50; b[4 * (2 * 4 + 3) + 2] = 7;
  const d = diffBuf(a, b, 4, [0, 0, 1, 1]);
  assert.deepEqual([d.px, d.max, d.inside, d.outside, d.bbox], [3, 50, 1, 2, [0, 0, 3, 2]]);
  assert.equal(diffBuf(a, Buffer.alloc(8), 4).px, -1);
});

test('floorCheck: within the floor passes, over it fails, no floor names what to add', () => {
  const floor = { frames: { 780: { warmFresh: { px: 100, max: 20 } } } };
  assert.equal(floorCheck(floor, 780, 'warmFresh', { px: 100, max: 20 }).ok, true);
  assert.equal(floorCheck(floor, 780, 'warmFresh', { px: 101, max: 20 }).ok, false);
  assert.equal(floorCheck(floor, 780, 'warmFresh', { px: 0, max: 21 }).ok, false);
  assert.match(floorCheck(floor, 744, 'warmFresh', { px: 0, max: 0 }).bar, /no control floor for f744/);
});

test('a run is stuck or blocked by its error, otherwise pass only when every check passes', () => {
  const ok = { pass: true }, no = { pass: false };
  assert.equal(runStatus([ok], null), 'pass');
  assert.equal(runStatus([ok, no], null), 'fail');
  assert.equal(runStatus([ok], new KitFail('x')), 'fail');
  assert.equal(runStatus([ok], new KitStuck('frame f1 never exact')), 'stuck');
  assert.equal(runStatus([ok], new KitBlocked('no key')), 'blocked');
});

test('the line status is the worst run; only pass exits 0', () => {
  const runs = s => s.map(status => ({ status }));
  assert.equal(verdictStatus(runs(['pass', 'pass'])), 'pass');
  assert.equal(verdictStatus(runs(['pass', 'fail', 'stuck'])), 'stuck');
  assert.equal(verdictStatus(runs(['fail', 'blocked'])), 'blocked');
  assert.equal(verdictStatus([]), 'blocked');
  assert.deepEqual(['pass', 'fail', 'stuck', 'blocked'].map(exitCode), [0, 1, 1, 1]);
  assert.equal(exitCodeOf([{ status: 'pass' }, { status: 'pass' }]), 0);
  assert.equal(exitCodeOf([{ status: 'pass' }, { status: 'fail' }]), 1);
  assert.equal(exitCodeOf([]), 1);
});

test('the md line carries status, head, cache, the first failing check and the evidence folder', () => {
  const v = { line: 'E5', status: 'fail', head: '85e79f75', port: 5194, cache: { cacheLeft: 123, filmPath: 'films/verify-lines', filmTag: 'abc' }, restored: true, evidence: 'films/x',
    runs: [{ status: 'fail', checks: [{ name: 'head moved', measured: 0, bar: '86 px +-10', pass: false }] }], chromesAtStart: 4 };
  const l = mdLine(v);
  for (const part of ['E5 · FAIL · 85e79f75', 'port 5194', 'cacheLeft 123', '0/1 runs', 'head moved: 0 vs 86 px +-10', 'film films/verify-lines tag abc', 'restored yes', 'evidence: films/x']) assert.ok(l.includes(part), part);
});

test('lint: waitForTimeout, setTimeout, raw mouse and keyboard fail in a line; comments and helpers pass', () => {
  const bad = ['await p.waitForTimeout(500);', 'setTimeout(r, 5)', 's.page.mouse.click(1, 2)', 'await page.keyboard.press("z")'];
  for (const src of bad) assert.equal(violations(src).length, 1, src);
  assert.deepEqual(violations('// never page.mouse here\nawait press(s, { a: "x" });\nconst r = await edit(s, t);'), []);
  assert.equal(violations('a\nb\ns.page.waitForTimeout(1)')[0].line, 3);
});

test('lint: every line file in the kit passes', () => {
  assert.deepEqual(lintLines(new URL('../..', import.meta.url).pathname), []);
});
