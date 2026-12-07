# Studio: People (who, outfit, acting, position)

You open the People tab in the right pane. "Who is on screen" shows one chip per role. "Person" chips pick who plays the role. Outfit tiles dress the person for the whole film. Acting chips change the acting at the word under the playhead, and "Back to the film's own acting" undoes that. Arrows move the person 0.3 m. "Drag on stage" is a stub. The picture rebuilds in place and no page reload happens.

## How to get to it

Open the studio on a COPY of the film (see "Manual walk" in the Studio section of `.claude/skills/verify/SKILL.md`), then click the People tab.

## Walk it like a user

1. Pause. Pick Otis in "Who is on screen". Look: the Person chips show his current spec.
2. Pick an outfit tile. Look: the picture changes, the pose stays, a toast says "Saved film.json · N ms". Bug if the page reloads or the pose resets.
3. Move the playhead onto a word. Pick an Acting chip. Scrub back over the word. Look: the new acting plays at that word only.
4. Click "Back to the film's own acting". Look: the original acting returns.
5. Click a Position arrow. Look: the person shifts 0.3 m, in the shot.
6. Open film.json and check the edit is there (acts[i].people.cast.<who>.spec/.costume, people.anim.<who>, cast.<who>.at).

## Try to break it

- Click two outfit tiles fast: only the first is kept (07/12).
- Press Z after a People edit: nothing happens, it is not on the Undo stack (07/12).
- Pick acting while the film plays (the word comes from the playhead time).
- Pick acting on the last word.
- Select a sound chip first, then open People: the pane stays on the sound cue (07/12).

## Source

- styles/stick-man/studio/people.js:52 (handle), :41 (commit), :32 ("Drag on stage" stub)
- POST /api/people, tools/run/studio.mjs:137 (writePeople)
- live edit: ctx.sync (studio.html liveSync) -> reel.sync (engine/play.js doSync); a server error rolls the acts back (ctx.rollback), Z undoes it (ctx.undoable)

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- Outfit navy: 802 ms, in place, no reload.
- Acting "Gest ShakeNo" at the word "freezes.": 628 ms, in place, no reload.
- Bugs seen: two fast outfit clicks keep only the first; Z does nothing after a People edit; the sound cue pane stays when People is opened.
