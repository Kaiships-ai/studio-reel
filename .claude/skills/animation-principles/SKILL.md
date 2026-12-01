---
name: animation-principles
description: Disney's 12 principles of animation (squash & stretch, anticipation, staging, straight ahead / pose to pose, follow through, slow in / out, arcs, secondary action, timing, exaggeration, solid drawing, appeal), vendored from dylantarre/animation-principles (MIT). Use to direct or audit character animation in a reel (stick-man, 3D, hand-drawn) before blocking a scene, or when the motion feels dead, stiff or copied.
---

# Animation principles (vendored)

The 12 upstream principle files sit unchanged under `skills/11-by-principle-focus/<name>/SKILL.md` (MIT: `LICENSE`,
upstream `README.md`): squash-stretch-mastery, anticipation-mastery, staging-mastery, straight-ahead-pose-mastery,
follow-through-overlapping, slow-in-out-mastery, arc-mastery, secondary-action-mastery, timing-principle-mastery,
exaggeration-mastery, solid-drawing-mastery, appeal-mastery. Read the one the task needs. The other 132 upstream files
(UI, web and tool motion, personas, domains) were removed 02/12: no reel step read them, and two contradicted the
stick-man craft (make-reel-stick-man STANDARD.md §6, §7). Hair is rigid in stick-man films: follow-through applies to
cloth, never to hair or caps (rule `hair-rigid`).

## Audit a reel against the 12

1. Watch the clip at full speed, then each shot on a contact sheet every 2-3 frames.
2. For each principle and each shot: yes / partly / no, with a frame number as evidence and, where the engine gives one, a
   number (stick-man: `shot.mjs --dbg` joint paths for arcs, easing and follow-through; pose angles for exaggeration).
3. Name the cause: the shot data, a verb or pose in the kit, or the engine itself (what it cannot do yet).
4. Order the fixes by what the viewer sees most. A fix the engine cannot do yet is a kit task, not a data tweak.
5. Show the result next to the reference at the same timestamps.
