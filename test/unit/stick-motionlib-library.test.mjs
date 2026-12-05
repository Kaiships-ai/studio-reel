// tier: heavy
// The stick-man motion library (styles/stick-man/motion-lib) and the two rig rules it leans on: a hand on a target stays
// there or says how far it is off (rig K4), and a carried prop is a solid with mass (rig K5).
// Split in three so the legs run them side by side: this one runs every clip of the library through motionlib.mjs; stick-motionlib.test.mjs and stick-motionlib-bodies.test.mjs hold the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkAll, clipFiles } from '../../styles/stick-man/tools/gates/motionlib.mjs';
import { ALL, getClip } from '../../styles/stick-man/motion-lib/index.js';
import { BODIES } from '../../styles/stick-man/motion-lib/bodies.js';

test('the library has 75 clips on 7 bodies, and every one passes motionlib.mjs (naming, seam, base, joint gate, feet)', async () => {
  assert.equal(ALL.length, 75);
  assert.equal(clipFiles().length, 75);
  assert.deepEqual(Object.keys(BODIES), ['adult', 'heavy', 'thin', 'child', 'teen', 'toddler', 'elder']);
  // every body stands, walks and runs (the adult's standing idle is the captured Idle_Stand_Loop); the teen only stands (its made walk and run
  // fail the body gate) and the toddler has no run (stick-bodies-age.test.mjs)
  const NONE = { teen: ['Move_Walk_Fwd_Loop', 'Move_Run_Fwd_Loop'], toddler: ['Move_Run_Fwd_Loop'] };
  for (const b of Object.keys(BODIES)) for (const c of [b === 'adult' ? 'Idle_Stand_Loop' : 'Idle_Breath_Loop', 'Move_Walk_Fwd_Loop', 'Move_Run_Fwd_Loop']) {
    if (NONE[b]?.includes(c)) assert.throws(() => getClip(c, b), new RegExp(`has no ${b} version`)); else assert.equal(getClip(c, b).body, b);
  }
  const bad = (await checkAll()).filter(r => r.fails.length);
  assert.deepEqual(bad.map(r => `${r.name || r.file}: ${r.fails.join('; ')}`), []);
});

// ------------------------------------------------------------------ rig K4: a hand on its target

// ------------------------------------------------------------------ the same rules through the real rig (cast.js, headless)

// ------------------------------------------------------------------ the solved-joint gate: the film's own measure

// Faults the gate passed and the batch 1 contact sheets and review showed (25/11)
// a walk that is not in the library (a film's start and stop on it failed the review of the five adult clips), kept here as it was for
// the checks below: a captured gait on every body, and the slowest adult walk there has been
// the floor's standard poses (acts/floor.js) held, on no clip of the library's
// every clip PR 202 made (the acts, and the elder's old walk): none may sit on the baseline of older faults
// how close two limb lines come (sampled along one)
// Limits re-set from principle (Studio 25/11, gate (d)), written before the clips were measured against them:
// HAND_CM (was 12, "from seen values"): the library's own cap on a hand, perform.js HAND_MAX (8 cm a frame, 2.4 m/s, a quick
// gesture), as the 'kaiships' dose plays it (DOSE_E: every angle 1.3 times as far from the act's first key): 10.4 cm a frame
// ONCE (Terrified was <= 5.3 s, its own 5.23): the adult's Terrified is its act (the capture's span) plus the library's way in (14
// frames) and the rise out of the crouch, which may take no more than 60 frames (2 s: twice a brisk sit-to-stand; the capture never
// stands up, so the rise is the clip's own). RISE: the head never comes up faster than 2.5 cm a frame (0.75 m/s, a brisk
// sit-to-stand's), whatever the body's size (the legs push a light body up as fast).
// (Set after the first measure, unlike the others: the first rise limit scaled with the root of the body's size and assumed an
// easing whose peak is 1.5 times its mean; the library's 'slow' ease peaks at 2.3, and no child rise fitted both that and the
// child's quick clock. ONCE in seconds is longer than before, 6.2 s against 5.3: the rise was 8 frames, now it is acted)
