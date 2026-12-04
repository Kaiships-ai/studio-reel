// Station 3 of the one-line flow (STANDARD.md §3, Storyboard / Animatic): once the real voice has word times, the plan
// becomes a shot list (storyboard.json `scenes`, `shots`), one panel per shot is drawn from the film's data on the real page
// (a still at panel_f; the film's files are data written in no time, nothing is rendered as motion yet), animatic.mjs cuts it into a story reel timed to the voice
// (review/animatic_v001.mp4), and this check holds both before anything is built or rendered:
//   S1 voice length   the real voice (first word to last) inside the format's secondsBand (oneline-plan.mjs)
//   S2 hook           line 1's last word ends by the format's measured hook_seconds_max, else HOOK_S (prepro.mjs) seconds
//   S3 shot length    every shot stays on screen >= MIN_SHOT_F (prepro.mjs) frames
//   S4 promise room   every promised change (must_show with a word) lands >= ROOM_F frames inside its shot, both ends
//   S5 twist hold     the last word is held >= TWIST_HOLD_F frames before the end
//   S6 story reel     the animatic exists, its frame count is the shot list's `last` (within REEL_TOL_F), it has audio
//                     at least as long as the voice
// Pure apart from `reelProbe` (ffprobe on the animatic). Limits written before the first measure (02/12).
import { HOOK_S, MIN_SHOT_F } from '../gates/prepro.mjs';
import { FRAMING, lineFrames, wordFrame, secondsBand } from './oneline-plan.mjs';
import { run } from '../../../../kit/env.mjs';

export const ROOM_F = 9, TWIST_HOLD_F = 12, REEL_TOL_F = 1;
// story intensity (0-10) by the format's beat: the curve prepro.mjs I1-I4 reads
export const BEAT_STORY = { hook: 6, fun: 4, turn: 6, cost: 7, twist: 9 };
const FEEL = { day: 'the fun of the premise, light and open', night: 'the cost of it, alone in the dark' };

/** plan + word times -> { scenes, shots, last }: one shot per line (the format's camera rule), one scene per day/night act */
export function shotList(plan, words, F, fps = 30) {
  const { lines: LF, end } = lineFrames(plan, words, fps), scenes = [], shots = [];
  plan.lines.forEach((l, i) => {
    const sc = l.time === 'night' ? 'S2' : 'S1';
    if (!scenes.some(s => s.id === sc)) scenes.push({ id: sc, feel: FEEL[l.time], set: `street-${l.time}` });
    const move = /^Move_/.test(l.action) ? 'truck' : 'static';
    const beat = F.beats.find(b => b.id === l.beat);
    shots.push({ id: `SH${String((i + 1) * 10).padStart(3, '0')}`, scene: sc, f0: LF[l.id][0], lines: [l.id], size: l.size, lens: FRAMING[l.size]?.[1],
      angle: 'eye', move, ...(move === 'truck' ? { dir: 'L>R' } : {}), purpose: `${l.beat}: ${beat?.show || l.beat}`, see: l.see || l.text,
      story: BEAT_STORY[l.beat] ?? 5, must_show: (l.must_show || []).map(m => m.kind), panel_f: panelFrame(l, LF[l.id], words, fps) });
  });
  // last = the frame count of the built film: reel.js plays frames 0..end inclusive, so the story reel runs end + 1 frames
  // (02/12 review: the reel was one frame short of its own render)
  return { scenes, shots, last: end + 1 };
}

/** the story reel against the final render of the same run: { reel, final, ok } (frames; equal or it is not the film) */
export const reelVsFinal = (reel, final) => ({ reel, final, ok: Number.isFinite(reel) && Number.isFinite(final) && Math.abs(reel - final) <= REEL_TOL_F });

/** the frame a shot's panel is taken at: 14 frames after its first promised word lands, else the middle of the line */
export function panelFrame(l, [a, b], words, fps = 30) {
  const m = (l.must_show || []).find(x => x.word != null);
  return m ? Math.min(Math.max(wordFrame(words, l.id, m.word, a, fps), a + 9) + 14, b - 1) : Math.round((a + b) / 2);
}

/** ffprobe the story reel: { frames, audio_s } | null */
export function reelProbe(mp4) {
  const v = run('ffprobe', ['-v', 'error', '-count_frames', '-select_streams', 'v:0', '-show_entries', 'stream=nb_read_frames', '-of', 'csv=p=0', mp4], { capture: true });
  if (v.status) return null;
  const a = run('ffprobe', ['-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=duration', '-of', 'csv=p=0', mp4], { capture: true });
  return { frames: parseInt(String(v.stdout), 10), audio_s: parseFloat(String(a.stdout)) || 0 };   // csv may end in a comma
}

/**
 * The check. plan, words (vo/words.json), F (the format), shots resolved by shotlist.mjs loadFilm (each with a, b, n),
 * last (frame), reel (reelProbe of the animatic or null). -> { state: 'PASS'|'FAIL', faults: [{ id, where, msg }], measures }
 */
export function storyCheck({ plan, words, F, shots, last, reel, fps = 30 }) {
  const faults = [], add = (id, where, msg) => faults.push({ id, where, msg });
  const spoken = words.filter(w => w.t1 > w.t0), voice_s = spoken.length ? spoken.at(-1).t1 - spoken[0].t0 : 0;
  const [lo, hi] = secondsBand(F), hookMax = F.hook_seconds_max ?? HOOK_S;
  if (!(voice_s >= lo && voice_s <= hi)) add('S1', 'voice', `the voice runs ${voice_s.toFixed(1)} s; the format wants ${lo}-${hi} s`);
  const l1 = spoken.filter(w => w.line === plan.lines[0].id), hook_s = l1.length ? l1.at(-1).t1 : Infinity;
  if (!(hook_s <= hookMax)) add('S2', plan.lines[0].id, `line 1 ends at ${hook_s.toFixed(2)} s; the hook must land by ${hookMax} s`);
  for (const s of shots) if (!(s.n >= MIN_SHOT_F)) add('S3', s.id, `${s.n} frames on screen; at least ${MIN_SHOT_F}`);
  const { lines: LF } = lineFrames(plan, words, fps);
  for (const l of plan.lines) for (const m of l.must_show || []) {
    if (m.word == null) continue;
    const [a, b] = LF[l.id], f = wordFrame(words, l.id, m.word, a, fps);
    if (!(f - a >= ROOM_F && b - f >= ROOM_F)) add('S4', l.id, `"${m.word}" (${m.kind}) lands ${f - a} frames after the cut and ${b - f} before the next; ${ROOM_F} each way`);
  }
  const lastWord = spoken.length ? Math.round(spoken.at(-1).t1 * fps) : last, hold = last - lastWord;
  if (!(hold >= TWIST_HOLD_F)) add('S5', plan.lines.at(-1).id, `the last word is held ${hold} frames; at least ${TWIST_HOLD_F}`);
  if (!reel) add('S6', 'animatic', 'no story reel (review/animatic_v001.mp4 missing or unreadable)');
  else {
    if (!(Math.abs(reel.frames - last) <= REEL_TOL_F)) add('S6', 'animatic', `${reel.frames} frames; the shot list ends at ${last}`);
    if (!(reel.audio_s >= voice_s)) add('S6', 'animatic', `audio ${reel.audio_s.toFixed(2)} s, shorter than the voice ${voice_s.toFixed(2)} s`);
  }
  return { state: faults.length ? 'FAIL' : 'PASS', faults,
    measures: { voice_s: +voice_s.toFixed(2), hook_s: +hook_s.toFixed(2), shortest_shot_f: Math.min(...shots.map(s => s.n)), twist_hold_f: hold, reel } };
}

export function report(R, rel) {
  return [`# Story reel check: ${rel}`, '', `**${R.state}**  (station 3, tools/run/oneline-storyreel.mjs)`, '',
    `voice ${R.measures.voice_s} s · hook ends ${R.measures.hook_s} s · shortest shot ${R.measures.shortest_shot_f} f · twist held ${R.measures.twist_hold_f} f · reel ${R.measures.reel ? `${R.measures.reel.frames} f, audio ${R.measures.reel.audio_s} s` : 'missing'}`, '',
    ...(R.faults.length ? R.faults.map(f => `- ${f.id} ${f.where}: ${f.msg}`) : ['- no faults']),
    ...(R.prepro ? ['', `prepro.mjs (advisory, not blocking): ${R.prepro}`] : []), ''].join('\n');
}
