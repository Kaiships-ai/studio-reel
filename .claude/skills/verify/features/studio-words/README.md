# Studio: Words and captions

You click a word on the Words lane. The Words tab shows a "Caption on screen" box, the spoken line (read-only), Caption position (Big centre, Bottom, Follow person is a stub) and Caption size S/M/L. Typing changes the caption in place. Clicking a chip on the Sound lane shows a read-only "Sound cue" pane.

## How to get to it

Open the studio on a COPY of the film (see "Manual walk" in the Studio section of `.claude/skills/verify/SKILL.md`), click a word on the Words lane.

## Walk it like a user

1. Type in the Caption box. Look: the caption changes after about 350 ms, in place.
2. Pick Size L and Bottom. Look: the caption grows and moves.
3. Clear the box. Look: say whether the spoken word comes back or the caption is empty.
4. Click a Sound chip. Look: a read-only "Sound cue" pane ("sound edits come later").

## Try to break it

- Type, pause one second, type again: the box loses focus and the keys go to the page (07/12).
- Type while the film plays.
- Type more than 40 characters.
- Click another word within 350 ms of typing.
- Press Z or Space after focus is lost.
- No undo ("no undo yet").

## Source

- studio.html:484-499 capEdit -> POST /api/words (writeWords, tools/run/studio.mjs:39)
- writes acts[0].words.captions.text['L<line>:<i>'], size, place; redraw via reel.captions.set
- Sound pane: paneSound, styles/stick-man/studio/words.js:24 (no route)

## Last walked

07/12/2026, on a copy of films/bulls-allout, headed Chrome 1440x900, by hand (no run.mjs, no budget).

- Caption edit took 19 ms, on the right word.
- After about 1 s of pause the box lost focus and the next keys went to the page (bug).
