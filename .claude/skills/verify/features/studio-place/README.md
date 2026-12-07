# Studio: Place

You open the Place tab. A grid shows worlds and place modules. Time of day chips are really Light presets. A note says "Kept: people, acting, camera, words, voice. Rebuilds this part." Picking a place reloads the page.

## How to get to it

Open the studio on a COPY of the film (see "Manual walk" in the Studio section of `.claude/skills/verify/SKILL.md`), click the Place tab.

## Walk it like a user

1. Seek to 0:26. Pick another place (village bullring). Look: reload, the film autoplays, the playhead is lost.
2. Seek back to 0:26. Look: the new set is there.
3. Compare people, acting, camera and words with before. The note says they are kept: bug if one changed.
4. Pick a Time of day chip. Look: it behaves like a Light preset.

## Try to break it

- Click a place before /api/places has loaded.
- Pick a place, then a time of day.
- Pick the same place twice.
- Not on Undo.

## Source

- styles/stick-man/studio/world.js:47-51
- studio.html:532; GET /api/places; POST /api/world kind place writes acts[i].place.set/setOpts/setModule

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- village bullring at 0:26: reload 0.88 s, autoplay, playhead lost; the new set showed after seeking back.
