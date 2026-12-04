// Station 3 of the one-line flow (tools/run/oneline-storyreel.mjs): the shot list from a plan, and the story reel check
// that stops a film before build. Each check has a control that must FAIL.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs'; import path from 'node:path';
import { readFormat, secondsBand } from '../../styles/stick-man/tools/run/oneline-plan.mjs';
import { shotList, storyCheck, reelVsFinal, ROOM_F, TWIST_HOLD_F } from '../../styles/stick-man/tools/run/oneline-storyreel.mjs';
import { HOOK_S } from '../../styles/stick-man/tools/gates/prepro.mjs';
import { SIZES, ANGLES, MOVES } from '../../styles/stick-man/tools/run/shotlist.mjs';

const F = readFormat('what-if').format, FPS = 30;
const line = (i, o = {}) => ({ id: `L${String(i).padStart(2, '0')}`, beat: i === 1 ? 'hook' : i < 6 ? 'fun' : 'cost', text: 'one two three four five six seven eight nine ten',
  time: i < 6 ? 'day' : 'night', action: 'Idle_Stand_Loop', expr: 'neutral', size: 'WS', see: 'x', must_show: [{ kind: 'figure' }], ...o });
const plan = (o = {}) => ({ title: 't', mood: 'eerie', lead: 'BRAM', lines: Array.from({ length: 9 }, (_, k) => line(k + 1, o[k + 1] || {})) });
// line k starts at k * gap s; words 0.25 s each, 0.27 s apart (line 1 ends at 2.68 s)
const words = (p, gap = 3.6, first = 0.27) => p.lines.flatMap((l, k) => l.text.split(' ').map((w, i) => {
  const t0 = k * gap + i * (k ? 0.3 : first); return { line: l.id, i, word: w, t0: +t0.toFixed(3), t1: +(t0 + 0.25).toFixed(3), est: false }; }));
// shots resolved the way shotlist.mjs loadFilm does (a = f0, b = next a, last = the voice end + 18)
function resolve(p, w) {
  const { shots } = shotList(p, w, F), last = Math.round(w.at(-1).t1 * FPS) + 18;
  shots.forEach((s, i) => { s.a = s.f0; s.b = i + 1 < shots.length ? shots[i + 1].f0 : last; s.n = s.b - s.a; });
  return { shots, last };
}
const check = (p, w, reel) => { const { shots, last } = resolve(p, w); return storyCheck({ plan: p, words: w, F, shots, last, reel: reel === undefined ? { frames: last, audio_s: 40 } : reel }); };

test('the shot list: one shot per line, every field prepro.mjs C2 asks, names from shotlist.mjs', () => {
  const p = plan({ 2: { action: 'Move_Walk_Fwd_Loop' } }), { scenes, shots } = shotList(p, words(p), F);
  assert.equal(shots.length, 9);
  assert.deepEqual(scenes.map(s => s.id), ['S1', 'S2']);
  for (const s of shots) {
    for (const k of ['id', 'scene', 'size', 'angle', 'move', 'purpose', 'see', 'story']) assert.ok(s[k] != null && s[k] !== '', `${s.id} ${k}`);
    assert.ok(SIZES.includes(s.size) && ANGLES.includes(s.angle) && MOVES.includes(s.move));
  }
  assert.equal(shots[1].move, 'truck');
  assert.equal(shots[0].f0, 0);
});

test('a plan that fits passes', () => {
  const p = plan(); const R = check(p, words(p));
  assert.equal(R.state, 'PASS', JSON.stringify(R.faults));
});

test('controls: each check fails on its own fault', () => {
  const p = plan(), w = words(p);
  // S1: the voice too short for the format (9 lines at 2.0 s = 18 s < 28 s)
  assert.deepEqual(check(p, words(p, 2.0)).faults.map(f => f.id).filter(x => x === 'S1'), ['S1']);
  // S2: line 1 still talking past HOOK_S
  const slow = words(p, 3.6, 0.36);
  assert.ok(slow.filter(x => x.line === 'L01').at(-1).t1 > HOOK_S);
  assert.ok(check(p, slow).faults.some(f => f.id === 'S2'));
  // S3: line 5 starts 3.2 s early, leaving line 4 a 12-frame shot
  const tight = w.map(x => x.line === 'L05' ? { ...x, t0: x.t0 - 3.2, t1: x.t1 - 3.2 } : x);
  assert.ok(check(p, tight).faults.some(f => f.id === 'S3'));
  // S4: the promised word is the first word of its line (0 frames after the cut)
  const p4 = plan({ 7: { must_show: [{ kind: 'figure' }, { kind: 'dark', word: 'one' }] } });
  assert.ok(check(p4, words(p4)).faults.some(f => f.id === 'S4' && f.msg.includes(`${ROOM_F} each way`)));
  const p4ok = plan({ 7: { must_show: [{ kind: 'figure' }, { kind: 'dark', word: 'five' }] } });
  assert.ok(!check(p4ok, words(p4ok)).faults.some(f => f.id === 'S4'));
  // S6: no story reel, a reel short of the shot list, a reel with no audio
  assert.ok(check(p, w, null).faults.some(f => f.id === 'S6'));
  const { last } = resolve(p, w);
  assert.ok(check(p, w, { frames: last - 5, audio_s: 40 }).faults.some(f => f.id === 'S6'));
  assert.ok(check(p, w, { frames: last, audio_s: 0 }).faults.some(f => f.id === 'S6'));
});

test('S5: the twist must be held', () => {
  const p = plan(), w = words(p), { shots, last } = resolve(p, w);
  const R = storyCheck({ plan: p, words: w, F, shots, last: Math.round(w.at(-1).t1 * FPS) + TWIST_HOLD_F - 1, reel: { frames: Math.round(w.at(-1).t1 * FPS) + TWIST_HOLD_F - 1, audio_s: 40 } });
  assert.ok(R.faults.some(f => f.id === 'S5'));
  assert.ok(!check(p, w).faults.some(f => f.id === 'S5'), `held ${last}`);
});

test('S1: the 02/12 Gemini take of 46.1 s (the same script ran 35.4 s before) stops the film', () => {
  const p = plan(), long = words(p, (46.1 - 2.95) / 8), short = words(p, (35.4 - 2.95) / 8);   // 10 words a line: the last line takes 2.95 s
  const v = w => w.at(-1).t1 - w[0].t0;
  assert.ok(Math.abs(v(long) - 46.1) < 0.01 && Math.abs(v(short) - 35.4) < 0.01, `${v(long)} ${v(short)}`);
  const R = check(p, long);
  assert.equal(R.state, 'FAIL'); assert.ok(R.faults.some(f => f.id === 'S1' && /the format wants 30-40 s/.test(f.msg)));
  assert.ok(!check(p, short).faults.some(f => f.id === 'S1'));
});

test('the story reel runs the frames the render plays (0..end inclusive), and a reel of another length is caught', () => {
  const p = plan(), w = words(p), { last } = shotList(p, w, F);
  assert.equal(last, Math.round(w.at(-1).t1 * FPS) + 18 + 1);
  assert.equal(reelVsFinal(971, 971).ok, true);
  assert.equal(reelVsFinal(884, 971).ok, false, 'the 02/12 review: a reel 87 f short of its render');
  assert.equal(reelVsFinal(undefined, 971).ok, false, 'no reel measured is never a match');
});

const FX = path.resolve(import.meta.dirname, '../fixtures/voice-director');
const RC = readFormat('ricksclips').format, BULLS = JSON.parse(fs.readFileSync(path.join(FX, 'bulls-r2.json'), 'utf8'));
const takeWords = edit => JSON.parse(fs.readFileSync(path.join(FX, 'r2fix-b-timeline.json'), 'utf8')).lines
  .flatMap(l => l.words.map((w, i) => ({ line: l.id, i, word: w.w, t0: w.t0 + edit, t1: w.t1 + edit, est: false })));
const s1s2 = w => { const { shots, last } = (() => { const { shots, last } = shotList(BULLS, w, RC); shots.forEach((s, i) => { s.a = s.f0; s.b = shots[i + 1]?.f0 ?? last; s.n = s.b - s.a; }); return { shots, last }; })();
  return storyCheck({ plan: BULLS, words: w, F: RC, shots, last, reel: { frames: last, audio_s: 99 } }).faults.filter(f => ['S1', 'S2'].includes(f.id)); };

test('ricksclips: one band, rick\'s measured seconds reaching Kai\'s approved take; the hook by rick\'s longest measured hook', () => {
  assert.deepEqual(RC.length.seconds, [39, 65]);
  const w = takeWords(0);
  assert.equal(RC.length.approved_take.voice_s, +(w.at(-1).t1 - w[0].t0).toFixed(2), 'the format holds the approved take\'s own measure');
  assert.equal(RC.length.approved_take.voice_s, 66.56);
  assert.deepEqual(secondsBand(RC), [39, 66.56]);
  assert.equal(RC.hook_seconds_max, 5.07);
  assert.deepEqual(secondsBand(F), F.length.seconds, 'a format with no approved take keeps its own seconds');
});

test('ricksclips: Kai\'s approved take (66.56 s, line 1 ends 4.48 s) passes S1 and S2; controls past the band and the hook fail', () => {
  assert.deepEqual(s1s2(takeWords(0)), []);
  const late = takeWords(0).map(w => w.line === 'L01' ? w : { ...w, t0: w.t0 + 0.1, t1: w.t1 + 0.1 });
  assert.deepEqual(s1s2(late).map(f => f.id), ['S1']);
  const slowHook = takeWords(0.6);
  assert.deepEqual(s1s2(slowHook).map(f => f.id), ['S2']);
  assert.match(s1s2(slowHook)[0].msg, /line 1 ends at 5\.08 s; the hook must land by 5\.07 s/);
});
