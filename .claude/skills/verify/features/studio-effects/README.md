# Studio: Effects

You open the Effects tab. "Add at <time>" has + Dust and + Smoke. A list "Effects in this part · N" shows each effect with earlier/later (6 frames) and delete. Cloth and springs "run by themselves". Every change reloads the page.

## How to get to it

Open the studio on a COPY of the film (see "Manual walk" in the Studio section of `.claude/skills/verify/SKILL.md`), park the playhead on a word, click the Effects tab.

## Walk it like a user

1. Click + Smoke. Look: reload, a new row in the list.
2. Seek back to that frame. Look for the puff where the action is. Bug if it sits far from the people or is hard to see.
3. Click + Dust. Click its earlier and later buttons. Look: the dust moves 6 frames. The Smoke row has no earlier/later buttons: smoke keeps its start in a `fire` beat, and the pane shows them only for effects with `f` or `from` (world.js:84). Known limitation.
4. Click delete on the Smoke row. Look: the row and its `fire` beat are gone (world.js:59).

## Try to break it

- Add at the last frame.
- Add twice on one frame (the name smoke_<frame> collides).
- Delete, then check its beat is gone.
- Move earlier than the act start.
- The position comes from the selected person, else the mean of all people, else [0,0,0.05]; no shot check.

## Source

- styles/stick-man/studio/world.js:36-66 (fxAt :37-42)
- studio.html:533-535; POST /api/world writes acts[i].effects.<kind>_<frame>, smoke also a beats {do:'fire', f}

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- + Smoke at 0:25.9 wrote smoke_777 at [0.42, 2.32, 0.05].
- Reload 0.88 s, autoplay, playhead lost.
- The puff showed as a small grey ball behind the table.
