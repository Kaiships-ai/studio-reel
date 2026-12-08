# Studio: Light

You open the Light tab. Eight preset tiles (Harsh sun, Warm, Sunset, Cool, Night, Storm and more) set the light. A scope switch picks "This moment" or "Whole film". A day-night slider changes on release, and a reset chip clears the edit. Every change reloads the page.

## How to get to it

Open the studio on a COPY of the film (see "Manual walk" in the Studio section of `.claude/skills/verify/SKILL.md`), click the Light tab.

## Walk it like a user

1. Pause on a moment. Pick a preset. Look: the page reloads, the picture is lit the new way.
2. Check the playhead and that nothing plays. Bug if the film autoplays or the playhead jumps.
3. Switch scope to Whole film, pick a preset. Look: all moments change.
4. Move the day-night slider and release. Look: one reload.
5. Click reset. Look: the original light returns.
6. Use History to go back (Light is not on Undo).

## Try to break it

- Click presets fast: the reload cuts a pending POST.
- Edit while playing.
- Switch scope after an edit.
- Night, then reset (lightBase is deleted).
- Look at the tiles: they are colour gradients, not frames.

## Source

- styles/stick-man/studio/world.js:28-35
- studio.html:531 -> world() studio.html:383 -> POST /api/world (writeWorld, tools/run/studio.mjs:74, applyWorld)
- writes acts[i].light, lightBase, lightEdit

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- Sunset at 0:00: page reloaded after 0.95 s, the film autoplayed, the playhead moved.
- "Night" was marked current on a sunset shot (bug).
- Tiles are colour gradients, not frames.

What keeps A5 flat: `reel.rebuild` in `styles/stick-man/engine/play.js` builds the new act beside the old one, swaps it in, then frees the old act with `disposeGpu`, which also reaches light shadow maps and the kit environment-map render targets that `disposeTree` misses. The L0 gate (`studio/film/test/panel-gate.mjs`) asserts 0 growth over 10 edits.

What keeps an outfit, acting or held-thing edit under 1 s (E3/E4/E7): `replace` in `styles/stick-man/engine/play.js` reuses the act's set (keyed on setModule, setOpts, use, backdrop) and rebuilds only the cast and things; the L0 gate prints `per outfit edit`.
